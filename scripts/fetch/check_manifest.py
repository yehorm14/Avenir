"""Check the raw inputs in data/manifest.yaml against the committed checksums in data/manifest.lock.json.

    python scripts/fetch/check_manifest.py           # compare with the lock; exit 1 on any difference
    python scripts/fetch/check_manifest.py --strict  # also exit 1 if a source has no files at all
    python scripts/fetch/check_manifest.py --update  # rewrite the lock from the files on disk

The check fails when a locked file is missing or its checksum changed, when a source has files the lock does not
list, or when a source that has files lacks a file named in the manifest's `expect` list (a partial download).
A source with no files on this machine is only reported as MISSING (or fails with --strict) while the lock lists no
files for it; once the lock lists files, they are reported missing and the check fails. After fetching new data on
purpose, run --update and commit data/manifest.lock.json so every machine (laptop, cluster) can confirm it has the
same files. Never commit data/raw/ itself.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import yaml

from _common import REPO, sha256

LOCK = REPO / "data" / "manifest.lock.json"
MANIFEST = REPO / "data" / "manifest.yaml"


def source_files(repo: Path, src: dict) -> list[Path]:
    """Files on disk for one manifest source (a folder, or a single committed file).

    Partial downloads (.part) and hidden files (.DS_Store, .gitkeep) are skipped so locks match across machines."""
    base = repo / src["path"]
    files = sorted(p for p in base.rglob("*") if p.is_file()) if base.is_dir() else []
    if base.is_file():  # a single committed file, e.g. data/curated/routes.csv
        files = [base]
    return [p for p in files if not p.name.endswith(".part") and not p.name.startswith(".")]


def current_lock(repo: Path, sources: list[dict]) -> dict[str, dict[str, str]]:
    """{source id: {repo-relative path: sha256}} for every manifest source, empty when it has no files."""
    return {
        src["id"]: {str(p.relative_to(repo)).replace("\\", "/"): sha256(p) for p in source_files(repo, src)} for src in sources
    }


def compare(
    locked: dict[str, dict[str, str]], current: dict[str, dict[str, str]], sources: list[dict]
) -> tuple[list[str], list[str]]:
    """(problems that fail the check, source ids with no files on this machine)."""
    problems, missing = [], []
    for src in sources:
        sid = src["id"]
        want, have = locked.get(sid, {}), current.get(sid, {})
        if sid not in locked:
            problems.append(f"{sid}: not in the lock (run --update)")
        if not have:
            missing.append(sid)
            if want:
                problems.extend(f"{sid}: missing {path}" for path in sorted(want))
            continue
        for path in sorted(want):
            if path not in have:
                problems.append(f"{sid}: missing {path}")
            elif have[path] != want[path]:
                problems.append(f"{sid}: changed {path}")
        problems.extend(f"{sid}: not in the lock {path}" for path in sorted(set(have) - set(want)))
        names = {Path(path).name for path in have}
        problems.extend(f"{sid}: expected file absent {name}" for name in src.get("expect", []) if name not in names)
    problems.extend(f"{sid}: in the lock but not in the manifest" for sid in sorted(set(locked) - {s["id"] for s in sources}))
    return problems, missing


def main(argv: list[str] | None = None, repo: Path = REPO) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--strict", action="store_true", help="also fail when a source has no files on this machine")
    ap.add_argument("--update", action="store_true", help="rewrite the lock from the files on disk")
    args = ap.parse_args(argv)

    lock_path, manifest_path = repo / "data" / "manifest.lock.json", repo / "data" / "manifest.yaml"
    sources = yaml.safe_load(manifest_path.read_text())["sources"]
    current = current_lock(repo, sources)
    for src in sources:
        files = current[src["id"]]
        licence = "ok" if src.get("licence_checked_by") else "licence not checked"
        if files:
            print(f"present  {src['id']:18s} {len(files)} files, {licence}")
        else:
            print(f"MISSING  {src['id']:18s} -> {src['path']}  ({src['how']})")

    if args.update:
        lock_path.write_text(json.dumps(current, indent=2, sort_keys=True) + "\n", newline="\n")
        print(f"\nwrote {lock_path.relative_to(repo)}: commit it so other machines can compare")
        return 0

    locked = json.loads(lock_path.read_text()) if lock_path.is_file() else {}
    problems, missing = compare(locked, current, sources)
    print(f"\n{len(sources) - len(missing)}/{len(sources)} sources present")
    for problem in problems:
        print(f"MISMATCH {problem}")
    if problems:
        print("The files on disk differ from data/manifest.lock.json. If the change is intended, run --update and commit.")
        return 1
    if args.strict and missing:
        print(f"--strict: {len(missing)} sources have no files on this machine: {', '.join(missing)}")
        return 1
    print("All present files match the lock.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
