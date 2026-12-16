PY ?= python

.PHONY: help run openapi data data-dry data-check data-lock data-sync adzuna check lint format-check test web-check secrets

help:
	@echo "make run         start the API on :8000 with reload"
	@echo "make openapi     export docs/openapi.json for the frontend client"
	@echo "make data        fetch scripted sources (ONS crosswalks, ASHE 2011-2025, Nomis defs)"
	@echo "make data-dry    show what would be fetched"
	@echo "make data-check  compare data/raw with data/manifest.lock.json (fails on a difference)"
	@echo "make data-lock   rewrite data/manifest.lock.json from the files on disk (then commit it)"
	@echo "make data-sync   rsync data/raw and snapshots to the cluster (needs .env)"
	@echo "make adzuna      take a dated Adzuna snapshot (laptop, keys in .env)"
	@echo "make check       lint + tests + secret scan, run before every push"

run:
	$(PY) -m uvicorn avenir_api.app:app --reload --port 8000

openapi:
	$(PY) -m avenir_api.export_openapi

data:
	$(PY) scripts/fetch/ons_files.py
	$(PY) scripts/fetch/ons_ashe.py --years 2011-2025
	$(PY) scripts/fetch/nomis_aps.py NM_218_1 --describe
	$(PY) scripts/fetch/nomis_aps.py NM_168_1 --describe
	$(PY) scripts/fetch/oid_demand.py
	@echo "Next: browser downloads for ESCO and ILO WP140 (see data/manifest.yaml),"
	@echo "then the Nomis data pulls with the dimension codes printed above."

data-dry:
	$(PY) scripts/fetch/ons_files.py --dry-run
	$(PY) scripts/fetch/adzuna_snapshot.py --dry-run
	$(PY) scripts/fetch/nomis_aps.py NM_218_1 --dry-run

data-check:
	$(PY) scripts/fetch/check_manifest.py

data-lock:
	$(PY) scripts/fetch/check_manifest.py --update

data-sync:
	bash scripts/sync_to_cluster.sh

adzuna:
	$(PY) scripts/fetch/adzuna_snapshot.py

lint: format-check
	ruff check .

format-check:
	ruff format --check .

test:
	$(PY) -m pytest
	$(PY) -m pytest apps/web/api/tests scripts/tests
	PYTHONPATH=prototypes/pathfinder-game/backend $(PY) -m pytest prototypes/pathfinder-game/backend/tests

web-check:
	npm --prefix apps/web test
	npm --prefix apps/web run format:check
	npm --prefix apps/web run build

secrets:
	$(PY) scripts/check_secrets.py
	@if command -v gitleaks >/dev/null; then \
		gitleaks git --no-banner --redact .; \
	elif [ -n "$$CI" ]; then \
		echo "gitleaks is not installed: CI must install it (see .github/workflows/check.yml)" >&2; exit 1; \
	else \
		echo "gitleaks not installed: skipped the git history scan (install it or rely on CI)"; \
	fi

check: lint test web-check secrets
