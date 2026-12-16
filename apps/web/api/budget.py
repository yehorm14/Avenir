"""Global (all visitors together) budgets for paid model calls, on top of the per-IP limits in rate_limit.py.

The per-IP limit stops one visitor from hogging the service, but many IPs (or one client behind a proxy that
is not configured, see TRUSTED_PROXY_HOPS) can still spend a provider's daily quota. These budgets cap the
total number of upstream calls per minute and per UTC day, counting every model request (each tool round of
the guide is one request). When a budget is spent the caller uses its offline fallback (prepared reply or the
browser's speechSynthesis) and a warning is logged once per period.

Settings (read on every call; 0 turns that cap off):
- `LLM_BUDGET_PER_MINUTE` (default 30) and `LLM_BUDGET_PER_DAY` (default 300): language model requests
- `TTS_BUDGET_PER_MINUTE` (default 10) and `TTS_BUDGET_PER_DAY` (default 40): speech model requests

State is in memory, per process, like the per-IP limits.
"""

from __future__ import annotations

import datetime as dt
import logging
import os
import threading
import time
from collections import deque
from collections.abc import Callable

log = logging.getLogger(__name__)

DEFAULTS = {
    ("llm", "minute"): 30,
    ("llm", "day"): 300,
    ("tts", "minute"): 10,
    ("tts", "day"): 40,
}

_minute: dict[str, deque[float]] = {}
_day: dict[str, tuple[dt.date, int]] = {}
_warned: set[tuple[str, str, object]] = set()
_lock = threading.Lock()
_clock: Callable[[], float] = time.monotonic
_today: Callable[[], dt.date] = lambda: dt.datetime.now(dt.UTC).date()  # noqa: E731


def set_clock(clock: Callable[[], float] | None = None, today: Callable[[], dt.date] | None = None) -> None:
    """Replace the time sources (tests); None restores the real ones."""
    global _clock, _today
    _clock = clock or time.monotonic
    _today = today or (lambda: dt.datetime.now(dt.UTC).date())


def reset() -> None:
    """Forget every count (tests)."""
    with _lock:
        _minute.clear()
        _day.clear()
        _warned.clear()


def limit(scope: str, period: str) -> int:
    raw = (os.environ.get(f"{scope.upper()}_BUDGET_PER_{period.upper()}") or "").strip()
    try:
        return max(0, int(raw)) if raw else DEFAULTS[(scope, period)]
    except ValueError:
        return DEFAULTS[(scope, period)]


def spend(scope: str) -> bool:
    """Count one upstream call for `scope` ("llm" or "tts"). False (and nothing counted) when a budget is spent."""
    per_minute, per_day = limit(scope, "minute"), limit(scope, "day")
    now, today = _clock(), _today()
    with _lock:
        recent = _minute.setdefault(scope, deque())
        while recent and recent[0] <= now - 60.0:
            recent.popleft()
        day, used = _day.get(scope, (today, 0))
        if day != today:
            day, used = today, 0
        if per_minute and len(recent) >= per_minute:
            _warn_once(scope, "minute", int(now // 60))
            return False
        if per_day and used >= per_day:
            _warn_once(scope, "day", today)
            return False
        recent.append(now)
        _day[scope] = (day, used + 1)
        return True


def _warn_once(scope: str, period: str, marker: object) -> None:
    """Called with the lock held."""
    if (scope, period, marker) not in _warned:
        if len(_warned) > 100:
            _warned.clear()  # only recent periods matter
        _warned.add((scope, period, marker))
        log.warning("%s budget per %s is spent; using the offline fallback", scope, period)
