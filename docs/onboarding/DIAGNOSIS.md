# Diagnosis: Avenir

_Date: 2026-12-15. Commit: 032cb15. Reviewed by the senior advisor: yes (2026-12-15, approve with changes)._

## Summary
Avenir is in good shape for a post-hackathon portfolio project: the app installs cleanly, about 840 automated checks pass in 20 seconds, CI proves the production image works with no network, and the core design (pure decision rules, sourced metrics, LLM text held to typed evidence) is sound. The biggest risks sit around the hosted demo: the guided sample mixes with the user's own saved plan (#33), and the public guide and text-to-speech endpoints are not yet safe to run with paid keys (security findings shared privately with the owner), so the demo should ship keys-free. Behind that, dependencies are unpinned, CI skips the branches the team will work on, and the offline data pipeline cannot rebuild the committed snapshots (runtime is unaffected). The most valuable next step is #33, then CI on `dev` and task branches, then a keys-free hosted demo (#13, #3).

## Scorecard
| Area | Rating (good / ok / weak / missing) | One-line reason |
|---|---|---|
| Runs locally from the README | ok | `scripts/setup.sh` plus `run-app.mjs` work, but setup fails on a machine whose `python3` is older than 3.12 unless the undocumented `AVENIR_SETUP_PYTHON` is set |
| Tests and coverage | good | 761 Python and 78 JS tests pass, 3 Playwright cases in CI; no coverage measurement, `packages/adapters` has no own tests, `App.tsx` (2111 lines) untested |
| Code structure | ok | Clean one-way package graph and pure decision layer; two API layers (one envelope, but two health endpoints and CORS configs), two rule-based rankers, pathway data in a packaged prototype; private cross-package imports |
| Error handling | good | Envelope everywhere, no tracebacks, adapters fall back; missing snapshots fall back to mocks; malformed ones fail fast by design |
| Security | ok (for a keys-free deploy) | Strict input models, safe rendering, keys kept out of logs, non-root image; gaps on public LLM/TTS endpoints that matter once keys are set (shared privately) |
| Dependencies | weak | Python has floors only and no lock; offline build deps (numpy, scipy, pyarrow, torch, sentence-transformers) undeclared; Dependabot version updates cover only GitHub Actions |
| Documentation | ok | Rich README, contracts, data sources and ML docs; several have drifted from the code (`docs/frontend`, `DEPLOY.md` `.env` claim, setup Python, dev proxy port) |
| CI / automation | good | SHA-pinned actions, least-privilege token, offline production smoke, browser journey; gitleaks and Python format check not run, triggers skip `dev` and task branches |
| Deployment | weak | Render blueprint and health check exist, but no verified hosted URL, `TRUSTED_PROXY_HOPS` unset, free tier sleeps when idle |
| Data pipeline reproducibility | weak | Runtime is deterministic, but the committed snapshots are the only trusted copy; the documented rebuild cannot run end to end and no real catalogue exists |

## Baseline
- Install: worked after setting `AVENIR_SETUP_PYTHON` to a uv-managed Python 3.13 (`bash scripts/setup.sh`, 14.5 s). Without it, setup exits 1: "Install Python 3.12 or newer" (system `python3` is 3.9.6).
- Tests: `. .venv/bin/activate && make check` exit 0 in 20.2 s:
  - `ruff check .`: all checks passed.
  - `pytest` (packages and `services/api`): 482 passed, 3 skipped (scipy not installed; `PATHFINDER_SLOW_TESTS`; `AVENIR_FREEZE`), 2 warnings.
  - `pytest apps/web/api/tests scripts/tests`: 247 passed.
  - `pytest` prototype backend: 32 passed.
  - `node --test` (`apps/web/tests`): 78 passed, 0 failed.
  - Prettier check: pass. Production build: pass (JS 382 kB, 119 kB gzip).
  - `scripts/check_secrets.py`: pass. Gitleaks: not installed locally, skipped.
- Lint: clean. Warnings: FastAPI `on_event` deprecation (`packages/ml/pathfinder_ml/service.py:83`), Starlette TestClient httpx deprecation.
- Not run: Playwright browser journey, `scripts/smoke-production.sh` (needs Docker), `pip-audit`, `npm audit`.

## Findings
Ordered by severity. Each has evidence (file:line or command output). Exploitable security details are in a private file shared with the owner, not in this document.

### High
1. **Public guide and TTS endpoints are not safe to run with paid keys.** Security findings shared privately with the owner. The publicly known part is issue #13 (`TRUSTED_PROXY_HOPS` unset in `render.yaml`, so behind Render's proxy visitors may share one rate-limit bucket; `apps/web/api/rate_limit.py:73-79`, `apps/web/api/README.md:260`). A keys-free hosted demo (as `render.yaml` is today) avoids the cost risks; they gate adding any key.
2. **The guided sample mixes with the user's own saved plan** (issue #33, confirmed: `apps/web/src/App.tsx:264` spreads existing preferences with `...p`, and nothing cancels the sample request after the user leaves). A privacy bug for an audience of minors, and it blocks the hosted demo (#3).

### Medium
3. **The data pipeline cannot rebuild the committed snapshots.** Runtime is deterministic and never runs the pipeline, so this only matters if the data will be refreshed (open question).
   - `data/manifest.lock.json` has 8 of 18 sources, all `{}`; `scripts/fetch/check_manifest.py:42-45` rewrites the lock from disk and never compares, though `docs/data-sources.md` and `scripts/sync_to_cluster.sh:14` tell people to compare it.
   - `scripts/fetch/ons_ashe.py:5,29` unzips to `data/raw/ashe/<edition>/` (for example `2024revised`), but `packages/ml/scripts/ashe_parse.py:64-66` expects `<year>_<edition>` and calls `int()` on the part before `_`.
   - The manifest says to hand-extract ILO WP140 Annex A1 from the PDF into `data/curated/ilo_exposure.csv`, while `packages/ml/scripts/ilo_parse.py:18` parses HTML from `data/raw/ilo_exposure/`.
   - `packages/etl/avenir_etl/build.py:42` imports `avenir_adapters.occupations_in_demand.parse`, which does not exist, so `--oid` crashes.
   - `requirements-data.txt` omits numpy, scipy, pyarrow, torch and sentence-transformers used by the build scripts. (Resolved by #34: these are now the `data` and `matcher` extras in `uv.lock`, see ADR-006.)
4. **No real catalogue or routes in production.** Only `snapshots/mock/catalogue.json` and `routes.json` exist (no curated row has `verified_by`), and `apps/web/api/product_data.py:27-48` strips mock data, so in production both are reported missing: `/api/v1` roadmaps have no routes, and with no `shortage` metric market-risk confidence is downgraded for every career (`packages/decision/avenir_decision/components.py:112`).
5. **Python dependencies are unpinned.** Floors only (`pyproject.toml:6-18`), no lock file; CI (`check.yml:26`) and the Docker image resolve the newest versions on every run. Dependabot version updates cover only GitHub Actions (`.github/dependabot.yml:3`); the npm bump in #26 came from security updates. CI tests Python 3.13 while the image ships 3.12.
6. **Tests silently skipped.** `packages/ml/tests/test_backtest_tiers.py:5` skips without scipy, which is not declared anywhere, so backtest tier tests never run (confirmed in the baseline). The real-model and code-freeze tests are gated on env vars CI never sets.
7. **CI gaps.** Triggers cover pushes to `main` and `codex/**` and PRs into them (`check.yml:3-7`), so `dev` and `task/**` branches get no CI; `ruff format` is only in pre-commit; gitleaks never runs in CI (the `secrets` target skips it when not installed), so history is not scanned; `npm run test:browser` fails on a clean checkout because `run-app.mjs:16-18` needs `dist/`.
8. **Data licences unverified, on a repo that is already public.** Every `licence_checked_by` in `data/manifest.yaml` is empty; ESCO is marked "verify"; serving stored Adzuna data as a fallback, Gemini-generated training statements (`packages/ml/scripts/m1_gen_statements.py:24`) and the packaged `avenir_pathfinder` pathway data are not checked against terms.
9. **Two rankers and two data stores.** The main journey ranks with `apps/web/api/ranking.py` and `discovery.py`; only the Decision review screen uses `packages/decision` via `/api/v1/recommendations` (`apps/web/src/DecisionReview.tsx:144`). Pathway data lives in `avenir_pathfinder` (packaged from `prototypes/`), outside `snapshots/` and the manifest. Rules and evidence can diverge between the two.
10. **Frontend types and docs drift from the API.** `apps/web/src/types.ts:146-158` types bootstrap fields as `unknown` and omits fields the backend sends; experience endpoints return untyped `dict` (`apps/web/api/main.py:240-328`), so types cannot be generated yet; `docs/frontend` describes `/api/v1` endpoints the UI no longer calls; `DecisionReview.tsx:144-160` bypasses the shared `api()` helper.

### Low
- Risk confidence keeps the confidence of whichever side (market or disruption) is present (`packages/decision/avenir_decision/components.py:118-123`), against the module docstring; affects only the Decision review screen, reachability not checked.
- Startup fails fast on a malformed snapshot (`packages/contracts/avenir_contracts/data.py:61-62`). Intended (CI, smoke test and health check stop it), but the error message could name the file. Missing files already fall back to mocks or "missing".
- Guide cache write failures are silent (`apps/web/api/guide_cache.py:91-92`; TTS logs them, `tts.py:230`), and `/app` is root-owned while the app runs as `avenir` (`apps/web/Dockerfile:12-22`). Low value on Render's free tier, whose disk is wiped on every spin-down.
- Private cross-package imports: `apps/web/api/guide_claims.py:16`, `evidence_pack.py:17` (`_canon`), `tts.py:38`, `guide_llm.py:30` (`_deadline`).
- Setup and deploy docs drift: README omits `AVENIR_SETUP_PYTHON`; `docs/DEPLOY.md` says the app never reads `.env`, but `avenir_adapters/registry.py:20-51` loads it outside Docker; `vite.config.ts:9,15` proxies to port 8015 while `make run` serves 8000; `prototypes/pathfinder-game/README` names `app.data` instead of `avenir_pathfinder`.
- Decision weights are unnamed magic numbers (`components.py:99,112,115-118`, `fit.py:45,49`, `picks.py:50`, and `apps/web/api/ranking.py`), not documented outside the code.
- The hedge ignores the user's profile (`services/api/avenir_api/routes_write.py:117` uses `ProfileIn()` defaults).
- Render's free tier sleeps when idle, so the first visit to the portfolio demo can take about a minute.
- Dead or duplicate code: `prototypes/pathfinder-game/backend/app/` (about 2,000 lines) is used only by its own tests; three unreferenced `requirements.txt` files (removed by #34); dead CORS config in `apps/web/api/main.py:45-50`; two `ML()` instances (`product_data.py:16`, `main.py:159`); version-compat branches in `recommend.py:67-71` and `hedge.py:41`.
- Ruff excludes `packages/ml`; no Python type checker; no ESLint; no coverage tool.
- Docker base images not digest-pinned; `services/api/Dockerfile` runs as root with no health check and relies on a site-packages symlink (`services/api/Dockerfile:24-25`).
- `apps/web/api/main.py:491` path errors surface as 404 from the guide; the exhausted-key list never clears (`guide_llm.py:293-294`); `writer.py:129-133` breaker is not thread-safe.
- Committed snapshots rewrite `generated_at` on every build (`packages/ml/scripts/ml_common.py:15`); `data/processed/`, `data/models/` and `snapshots/adzuna/` are not gitignored.

## Strengths
- Pure, deterministic decision rules with documented tie-breaks; missing values stay missing and lower confidence (ADR-003).
- Every figure carries source, year, status and confidence, end to end from ML artefacts to UI.
- LLM output is held to typed, sourced facts with a template fallback; links and paths are built by the API, never the model.
- Works fully offline with no keys; CI proves it with `--network none`.
- Strong input validation (strict Pydantic models, SOC regex, length caps), no HTML injection sinks in the frontend, escaped plan export.
- Good engineering hygiene: SHA-pinned actions, least-privilege CI token, non-root production image, secret scanner with its own tests, network-blocking test fixtures.
- Accessibility work in the UI: focus-trapped dialog, keyboard chart inspection, live regions, reduced-motion support.

## Recommended roadmap
Ranked by the senior advisor; full table in `issue-triage.md`.
1. **#33** Keep the guided sample separate from the user's plan.
2. **One private security item** (shared privately with the owner): small, closes an exposure before any key is added.
3. **CI on `dev` and task branches**, Python format check and gitleaks in CI.
4. **Keys-free hosted demo:** confirm `TRUSTED_PROXY_HOPS` (#13), make the guide cache writable, add a CSP, deploy and verify the URL (#3).
5. **Lock Python dependencies**, Dependabot for pip and npm, declare scipy so skipped tests run, run `pip-audit` and `npm audit`.
6. Then: the remaining private security items before setting any paid key; data licences; docs drift; #31; documenting the decision weights. Data-pipeline repair waits for the owner's answer on refreshing data.

## Owner answers (2026-12-15)
- The project is in portfolio maintenance: make sure it works well and looks good; no new features. The data snapshots are frozen, so the data-pipeline findings (Medium 3, Medium 4) stay as known limits rather than work items.
- The hosted demo ships keys-free (recorded in ADR-005).

## Open questions for the owner
- Do you plan to run the hosted demo with LLM and TTS keys, or keys-free (template guide, browser speech)? This decides how urgent the private items are.
- Is `services/api` meant to stay a separately runnable product (Docker `api-only` profile), or only a library for the web app?
- Should the hedge use the user's quiz profile, or is the default profile intended?
- Should `prototypes/pathfinder-game/backend/app/` be kept for history or removed?
- Who owns `packages/ml` style now that ruff excludes it?
