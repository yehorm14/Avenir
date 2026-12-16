"""The manifest lock check: match, mismatch, missing, unlisted, partial download and --update, on temporary files."""

from __future__ import annotations

import importlib
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "fetch"))
check_manifest = importlib.import_module("check_manifest")

MANIFEST = """
sources:
  - id: ashe
    path: data/raw/ashe/
    how: script
    expect: [a.csv, b.csv]
  - id: routes
    path: data/curated/routes.csv
    how: committed
  - id: onet
    path: data/raw/onet/
    how: browser
"""


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    (tmp_path / "data" / "raw" / "ashe").mkdir(parents=True)
    (tmp_path / "data" / "curated").mkdir(parents=True)
    (tmp_path / "data" / "manifest.yaml").write_text(MANIFEST)
    (tmp_path / "data" / "raw" / "ashe" / "a.csv").write_text("a")
    (tmp_path / "data" / "raw" / "ashe" / "b.csv").write_text("b")
    (tmp_path / "data" / "raw" / "ashe" / "c.csv.part").write_text("partial")
    (tmp_path / "data" / "curated" / "routes.csv").write_text("route")
    return tmp_path


def _run(repo: Path, *args: str) -> int:
    return check_manifest.main(list(args), repo=repo)


def _lock(repo: Path) -> dict:
    return json.loads((repo / "data" / "manifest.lock.json").read_text())


def test_update_writes_every_source_and_skips_partial_downloads(repo):
    assert _run(repo, "--update") == 0
    lock = _lock(repo)
    assert set(lock) == {"ashe", "routes", "onet"}
    assert set(lock["ashe"]) == {"data/raw/ashe/a.csv", "data/raw/ashe/b.csv"}
    assert list(lock["routes"]) == ["data/curated/routes.csv"]
    assert lock["onet"] == {}


def test_matching_files_pass_and_a_source_with_no_files_fails_only_when_strict(repo, capsys):
    _run(repo, "--update")
    assert _run(repo) == 0
    assert "MISSING  onet" in capsys.readouterr().out
    assert _run(repo, "--strict") == 1


def test_a_changed_file_fails(repo, capsys):
    _run(repo, "--update")
    (repo / "data" / "raw" / "ashe" / "a.csv").write_text("edited")
    assert _run(repo) == 1
    assert "changed data/raw/ashe/a.csv" in capsys.readouterr().out


def test_a_missing_locked_file_fails_even_when_the_whole_source_is_gone(repo, capsys):
    _run(repo, "--update")
    (repo / "data" / "curated" / "routes.csv").unlink()
    assert _run(repo) == 1
    assert "routes: missing data/curated/routes.csv" in capsys.readouterr().out


def test_a_partial_download_fails_on_the_expected_file_and_the_lock(repo, capsys):
    _run(repo, "--update")
    (repo / "data" / "raw" / "ashe" / "b.csv").unlink()
    assert _run(repo) == 1
    out = capsys.readouterr().out
    assert "ashe: missing data/raw/ashe/b.csv" in out and "expected file absent b.csv" in out


def test_files_the_lock_does_not_list_fail_until_the_lock_is_updated(repo, capsys):
    _run(repo, "--update")
    (repo / "data" / "raw" / "onet").mkdir(parents=True)
    (repo / "data" / "raw" / "onet" / "new.csv").write_text("n")
    assert _run(repo) == 1
    assert "onet: not in the lock data/raw/onet/new.csv" in capsys.readouterr().out
    assert _run(repo, "--update") == 0 and _run(repo) == 0


def test_a_lock_missing_a_source_or_with_an_unknown_source_fails(repo, capsys):
    _run(repo, "--update")
    lock = _lock(repo)
    del lock["onet"]
    lock["retired"] = {}
    (repo / "data" / "manifest.lock.json").write_text(json.dumps(lock))
    assert _run(repo) == 1
    out = capsys.readouterr().out
    assert "onet: not in the lock (run --update)" in out and "retired: in the lock but not in the manifest" in out


def test_hidden_files_such_as_ds_store_are_ignored(repo):
    _run(repo, "--update")
    (repo / "data" / "raw" / "ashe" / ".DS_Store").write_text("finder")
    (repo / "data" / "raw" / "onet").mkdir(parents=True)
    (repo / "data" / "raw" / "onet" / ".gitkeep").write_text("")
    assert _run(repo) == 0
    assert _lock(repo)["onet"] == {}
