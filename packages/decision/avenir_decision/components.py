"""Return and risk components for each career.

Pure functions: no I/O, no network, no LLM. Each component is a weighted mean of the inputs
that are present (weights renormalised). Missing stays missing: it is skipped in the score
and lowers confidence. Pending metrics (source not loaded yet) are skipped in the score and
left out of confidence; exposure_uk is a cross-check only.

Risk combines market risk and disruption risk. When only one side has a score, risk uses that side
and its confidence drops one level (high to medium, medium to low): half the inputs are missing. The
reason stays visible because the missing side's own component has score None.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence

from avenir_contracts import Career, Components, ComponentScore, Metric, ProfileIn
from avenir_contracts.vocab import Confidence

from .confidence import component_confidence, downgrade, lowest
from .fit import fit_scores
from .normalise import rank_0_100

_RESILIENCE = ("resilience_covid", "resilience_cost_of_living", "resilience_tech_slump", "resilience_2008")

# Expected return: typical pay matters most, top-end pay a little, real pay growth over 10 years in between.
EXPECTED_RETURN_WEIGHTS = {"pay_median": 0.5, "pay_p90": 0.2, "real_pay_change_10y": 0.3}
# Market risk: the historical demand trend leads, crisis resilience next, the shortage list is a small signal.
MARKET_RISK_WEIGHTS = {"demand_trend": 0.5, "resilience": 0.35, "shortage": 0.15}
# A career on the shortage list carries no shortage risk (0); one off the list carries the full 100.
SHORTAGE_RISK_ON_LIST = 0.0
SHORTAGE_RISK_OFF_LIST = 100.0
# Share of risk from disruption: 0.2 for a student with no automation worry, up to 0.8 at full worry.
DISRUPTION_WEIGHT_BASE = 0.2
DISRUPTION_WEIGHT_PER_WORRY = 0.6
# An ILO exposure range wider than this (on a 0-1 scale) is uncertain enough to lower confidence one level.
EXPOSURE_WIDE_SPREAD = 0.2
# The UK (DfE) percentile and the ILO percentile disagreeing by more than this lowers confidence one level.
UK_EXPOSURE_DISAGREEMENT = 0.15


def _metric(career: Career, key: str) -> Metric | None:
    return career.metrics.get(key)


def _is_pending(m: Metric | None) -> bool:
    return m is not None and m.status == "pending"


def _value(m: Metric | None) -> float | None:
    return None if m is None or _is_pending(m) else m.value


def _inputs(career: Career, keys: Sequence[str]) -> list[Metric | None]:
    """Metrics for component_confidence: pending ones are left out; absent keys stay None."""
    return [m for m in (_metric(career, k) for k in keys) if not _is_pending(m)]


def _weighted(parts: Sequence[tuple[float, float | None]]) -> float | None:
    present = [(w, v) for w, v in parts if v is not None]
    if not present:
        return None
    total = sum(w for w, _ in present)
    return round(sum(w * v for w, v in present) / total, 1)


def _score(value: float | None, confidence: Confidence) -> ComponentScore:
    return ComponentScore(score=value, confidence="low" if value is None else confidence)


def _rank_metric(careers: Sequence[Career], key: str, higher_is_better: bool = True) -> dict[str, float | None]:
    return rank_0_100({c.soc2020: _value(_metric(c, key)) for c in careers}, higher_is_better)


def _disruption_confidence(career: Career) -> Confidence:
    exposure = _metric(career, "exposure")
    level = component_confidence([exposure])
    if exposure is None or exposure.value is None:
        return level
    if exposure.low is not None and exposure.high is not None and exposure.high - exposure.low > EXPOSURE_WIDE_SPREAD:
        level = downgrade(level)
    uk = _value(_metric(career, "exposure_uk"))
    # DfE is a percentile, not an ILO task-exposure mean. Use the supplied
    # all-occupation percentile; ranking this subset would change the population.
    ilo_percentile = exposure.extra.get("ilo_percentile")
    if (
        uk is not None
        and 0 <= uk <= 1
        and isinstance(ilo_percentile, (int, float))
        and not isinstance(ilo_percentile, bool)
        and 0 <= ilo_percentile <= 1
        and abs(uk - ilo_percentile) > UK_EXPOSURE_DISAGREEMENT
    ):
        level = downgrade(level)
    return level


def score_components(
    profile: ProfileIn,
    careers: Sequence[Career],
    affinity: Mapping[str, Mapping[str, float]],
) -> dict[str, Components]:
    """All five components per career soc2020. Ranks are across the careers passed in."""
    fit = fit_scores(profile, careers, affinity)
    pay = _rank_metric(careers, "pay_median")
    p90 = _rank_metric(careers, "pay_p90")
    growth = _rank_metric(careers, "real_pay_change_10y")
    demand = _rank_metric(careers, "demand_trend", higher_is_better=False)
    exposure = _rank_metric(careers, "exposure")

    resilience_means: dict[str, float | None] = {}
    for c in careers:
        vals = [v for v in (_value(_metric(c, k)) for k in _RESILIENCE) if v is not None]
        resilience_means[c.soc2020] = sum(vals) / len(vals) if vals else None
    resilience = rank_0_100(resilience_means, higher_is_better=False)

    w = DISRUPTION_WEIGHT_BASE + DISRUPTION_WEIGHT_PER_WORRY * profile.automation_worry
    rw, mw = EXPECTED_RETURN_WEIGHTS, MARKET_RISK_WEIGHTS
    out: dict[str, Components] = {}
    for c in careers:
        s = c.soc2020
        ret = _score(
            _weighted([(rw["pay_median"], pay[s]), (rw["pay_p90"], p90[s]), (rw["real_pay_change_10y"], growth[s])]),
            component_confidence(_inputs(c, ("pay_median", "pay_p90", "real_pay_change_10y"))),
        )
        shortage = _value(_metric(c, "shortage"))
        market = _score(
            _weighted(
                [
                    (mw["demand_trend"], demand[s]),
                    (mw["resilience"], resilience[s]),
                    (
                        mw["shortage"],
                        None if shortage is None else (SHORTAGE_RISK_ON_LIST if shortage == 1 else SHORTAGE_RISK_OFF_LIST),
                    ),
                ]
            ),
            component_confidence(_inputs(c, ("demand_trend", *_RESILIENCE, "shortage"))),
        )
        disruption = _score(exposure[s], _disruption_confidence(c))

        if market.score is None and disruption.score is None:
            risk = ComponentScore(score=None, confidence="low")
        else:
            present = [x for x in (market, disruption) if x.score is not None]
            risk_value = _weighted([(1 - w, market.score), (w, disruption.score)])
            level = lowest(*(x.confidence for x in present))
            if len(present) < 2:
                level = downgrade(level)  # one side of the risk score is missing
            risk = ComponentScore(score=risk_value, confidence=level)

        out[s] = Components(fit=fit[s], expected_return=ret, market_risk=market, disruption_risk=disruption, risk=risk)
    return out
