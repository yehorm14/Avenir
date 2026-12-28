# Architecture

_Last updated: 2026-12-28_

## Overview
Avenir helps UK school leavers compare careers (Computer Science and Finance, 412 occupation profiles, 20 demo careers in the quiz) using sourced pay, employment and automation-exposure evidence, then save a plan in the browser. One FastAPI process serves the React app and two API layers: the canonical `/api/v1` decision API (`services/api`) and the experience API (`apps/web/api`) that the UI calls. All evidence comes from committed JSON snapshots built offline from ONS, ILO, ESCO and other sources; live sources (Adzuna, an LLM, Gemini TTS) are optional and always fall back to snapshots or templates. See ADR-001 to ADR-005.

```mermaid
flowchart LR
  subgraph Offline["Offline data pipeline (manual)"]
    SRC["UK sources<br/>ONS ASHE/CPIH, Nomis, ILO WP140,<br/>ESCO, OID, Skills England"] --> FETCH["scripts/fetch<br/>(make data)"]
    FETCH --> RAW[("data/raw<br/>gitignored")]
    RAW --> MLB["packages/ml/scripts<br/>(build_artefacts.py)"]
    CUR[("data/curated/*.csv")] --> ETL["packages/etl<br/>avenir_etl.build"]
    MLB --> SNAPML[("snapshots/ml/*.json<br/>committed")]
    ETL -. "not run yet<br/>(no verified rows)" .-> SNAPCAT[("snapshots/mock catalogue, routes<br/>(no real file committed)")]
  end

  subgraph Runtime["Runtime: one container (apps/web/Dockerfile)"]
    APP["apps/web/api/application.py<br/>FastAPI app"]
    APP --> V1["services/api (avenir_api)<br/>/api/v1/* + /health"]
    APP --> EXP["apps/web/api/main.py<br/>/api/bootstrap, guide, tts,<br/>discovery, matches, ..."]
    APP --> SPA["apps/web/dist<br/>React SPA (static)"]
    V1 --> DEC["packages/decision<br/>pure ranking rules"]
    V1 --> CON["packages/contracts<br/>models, envelope, loader, ports"]
    EXP --> CON
    EXP --> RANK["apps/web/api/ranking.py, discovery.py<br/>main-journey ranker"]
    EXP --> PF["prototypes/pathfinder-game/backend<br/>avenir_pathfinder: packaged pathway data"]
    CON --> MLL["packages/ml pathfinder_ml<br/>artefact loader"]
    EXP --> ADP["packages/adapters<br/>Adzuna, LLM writer, deadlines"]
  end

  SNAPML --> MLL
  SNAPCAT --> CON
  ADP -. optional, keys .-> EXT["Adzuna API<br/>LLM endpoint<br/>Gemini TTS"]
  USER(["Browser<br/>localStorage avenir.v1"]) -->|same origin /api/*| APP
  USER --> SPA
```

## Tech stack
| Layer | Technology | Version | Notes |
|---|---|---|---|
| Backend | Python, FastAPI, Pydantic v2, uvicorn | Python >=3.12 (CI and Docker 3.12); versions locked in `uv.lock` | Hash-checked installs from the lock ([ADR-006](decisions/ADR-006-uv-lock-for-python-dependencies.md)) |
| Data and ML | pandas, openpyxl, xlrd, requests; numpy, scipy, pyarrow, torch, sentence-transformers for offline builds | pandas >=2.2 | Offline build deps are not declared anywhere |
| Frontend | React, TypeScript, Vite, plain CSS | React 19.3.1, TS 5.9.3, Vite 8.4.5 | Exact pins and `package-lock.json` |
| Tests | pytest, httpx TestClient, node:test, Playwright | pytest >=8, Playwright 1.66.1 | 797 Python, 114 JS and 110 browser tests pass (2 Python tests skipped) |
| Tooling | Ruff, Prettier, pre-commit (ruff, ruff-format, gitleaks), `scripts/check_secrets.py` | ruff v0.17.8 and gitleaks v8.30.1 in pre-commit | No type checker for Python, no ESLint |
| CI | GitHub Actions `check.yml` (`make check`, browser journey, offline production smoke) | Actions pinned to SHAs | Runs on pushes to `main`, `dev`, `task/**` and `codex/**` and on PRs into `main`, `dev` and `codex/**` |
| Hosting | Docker (`apps/web/Dockerfile`), Render free web service (`render.yaml`) | node:20-bookworm-slim, python:3.12-slim | Runs at https://avenir-zm41.onrender.com ([DEPLOY.md](DEPLOY.md)) |

## Modules
| Module / path | Responsibility | Depends on | Tests |
|---|---|---|---|
| `apps/web/api` | Production ASGI app (`application.py`): mounts `services/api`, adds experience endpoints wrapped in the same `ok()` envelope, the main-journey ranker (`ranking.py`, `discovery.py`), strips mock catalogue and routes data (`product_data.py`), security headers, rate limits (`rate_limit.py`), guide chatbot with evidence-checked claims (`guide_*.py`), TTS, outreach drafts, serves `dist/` | `avenir_api`, contracts, adapters, `pathfinder_ml`, `avenir_pathfinder` | 15 files, about 139 functions (`apps/web/api/tests`) |
| `apps/web/src` | React SPA: `App.tsx` holds the page frame and shared state, `routes.ts` the addresses and menu, with one file per page (`Jobs.tsx` with `JobList.tsx` and `JobPage.tsx`, `SubjectPage.tsx`, `Matches.tsx`, `Pathway.tsx`, `MyPlan.tsx` and so on); `Compare.tsx` is the home page, with `WaysIn.tsx` for the other ways to start; `useCatalogue.ts` loads the 412 jobs once for all pages, `useCareerDetails.ts` the full record of a job when a page needs it, and `jobFigures.ts` turns their metrics into the plain numbers of a `StageJob`; `PayHistory.tsx` is the one chart by year; `LatePage.tsx` loads the chatbot, BlackRock, evidence and subject pages when they are opened; `jobList.ts` orders the list and names the UK demand; shared look in `look.css` ([design](design.md)), and one small stylesheet per page; all API calls go through `api()` in `store.ts`, which ends a request that never answers; state in `localStorage` (`store.ts`) | `/api/*` same origin | 16 node:test files (logic, and one rendered chart) + 9 Playwright specs; `whole-visit.spec.mjs` walks from Compare to a downloaded plan on a phone |
| `apps/web/src/stage` | The crowds and the glass. `arrangements.ts` turns job figures into spots (pure), `motion.ts` moves the pieces (pure), `painter.ts` draws them with WebGL2 and `flatPainter.ts` without, `crowd.ts` owns the one canvas, `glass.ts` and `row.ts` are the glass over the radio buttons, `questions.ts` holds the four questions with their wording and source lines. Pages use `Floor.tsx`, `GlassRow.tsx` and `Source.tsx` with the plain `StageJob` type from `job.ts`. See [ADR-007](decisions/ADR-007-own-webgl2-code-for-the-crowds.md) | `types.ts`, `metricLabel.ts` | `tests/stage.test.mjs`, `browser/stage.spec.mjs` |
| `services/api` (`avenir_api`) | Canonical `/api/v1` decision API: 14 routes (careers, history, crises, backtest, routes, profile, recommendations, hedge, demo switch), envelope, error mapping, CORS, `/health` | contracts, decision, adapters | 6 files, 56 functions; `test_openapi.py` keeps `docs/openapi.json` current |
| `packages/contracts` (`avenir_contracts`) | Pydantic models (strict and loose), `Metric`, envelope, vocab, `load_data()` into `AvenirData`, ports with offline defaults, mock and example generators | `pathfinder_ml` | 4 files, 31 functions |
| `packages/decision` (`avenir_decision`) | Pure ranking: fit, components (return, market risk, disruption risk), picks, hedge, roadmap, notices, first-idea matching | contracts, `pathfinder_ml` (flag text) | 11 files, about 95 functions |
| `packages/adapters` (`avenir_adapters`) | Live adapters with deadlines, breakers and fallbacks: Adzuna, LLM explanation writer and number checks, `.env` loader (`registry.py`). Other subfolders are README-only stubs | contracts | No own tests; about 93 tests live in `packages/etl/tests` |
| `packages/etl` (`avenir_etl`) | Validates curated CSVs (`verified_by` gate) and builds `catalogue.json` and `routes.json` | contracts, adapters | 6 files, about 126 functions (includes adapter tests) |
| `packages/ml` (`pathfinder_ml`) | Stdlib artefact loader with mock fallback and schema-major check (`api.py`); optional BGE matcher service (`service.py`); offline build scripts in `packages/ml/scripts` | none at runtime | 4 to 5 files, about 48 functions (1 skipped without scipy, 1 slow) |
| `prototypes/pathfinder-game/backend` | `avenir_pathfinder` is packaged production data and the source of the UI's pathways (`pyproject.toml`, `apps/web/Dockerfile:19`): a second evidence store outside `snapshots/` and the manifest. The `app/` package is hackathon code used only by its own tests | none | 1 file, 32 functions |
| `scripts/` | `setup.sh`, `run-app.mjs`, `check_secrets.py`, `smoke-production.sh`, `fetch/*` (data download), `demo/pull_the_plug.py` | various | `scripts/tests` (2 files, 17 functions) |
| `data/`, `snapshots/` | Source manifest and lock, curated CSVs; committed JSON artefacts (`snapshots/ml`, mocks in `snapshots/ml/mock` and `snapshots/mock`) | n/a | Schema tests in `packages/ml/tests` |

## Data flow
1. **Startup.** `apps/web/api/application.py` calls `avenir_api.app.create_app()` with offline ports (SnapshotAds, TemplateExplanation, KeywordSuggester). `load_data()` reads `snapshots/` (or `AVENIR_SNAPSHOT_DIR`) and `ML()` reads `snapshots/ml` (or `PATHFINDER_ML_DIR`), falling back per file to mocks, into an in-memory `AvenirData`. The web layer loads its own product data and the catalogue of 412 occupations.
2. **Career journey.** The browser loads the SPA and calls `GET /api/bootstrap` (careers, tags, data status). The home page compares two jobs from `GET /api/catalogue`. The user answers the 8-question quiz or the guided conversation; `POST /api/matches` or `/api/discovery` ranks careers with the web layer's own rules (`apps/web/api/ranking.py`, `discovery.py`); career pages call `GET /api/careers/{soc}` and `/evidence-pack`; pathways come from `avenir_pathfinder`. Only the trade-offs on the subject pages (`DecisionReview.tsx`) call `POST /api/v1/recommendations`, which runs `avenir_decision.recommend()` (fit, components, ambitious/safe/balanced picks, hedge, roadmap, notices). So there are two rule-based rankers. Every metric carries source, year, status and confidence. The plan is saved to `localStorage` and can be exported as escaped HTML.
3. **Guide chatbot.** `POST /api/guide` is rate-limited per IP. With LLM keys set it asks the model, then validates every claim and number against typed evidence (`guide_claims.py`) and caches the answer; without keys or on failure it answers from templates and the app's data. `POST /api/tts` (rate-limited, daily quota) turns an answer into speech with Gemini TTS when a key is set; no page uses it.
4. **Offline data refresh (manual).** `make data` fetches scripted sources into `data/raw`; browser-only sources are downloaded by hand; `packages/ml/scripts/*` build `snapshots/ml/*.json`; `python -m avenir_etl.build` would build the catalogue from verified curated CSVs, but no row is verified yet, so only `snapshots/mock/` catalogue and routes exist. ML artefacts are committed; the real catalogue and routes are not.

## Data model
- **Career** (`avenir_contracts.models`): `soc2020` (4 digits), title, aliases, `isco08`, entry subjects, `metrics: dict[str, Metric]` (pay median and p90, real pay change, demand trend, resilience measures, automation exposure, shortage).
- **Metric**: `value` (None means missing), `low`, `high`, `unit`, `as_of`, `source`, `confidence`, `flags`, `status` (final, preliminary, mock, pending), `region`.
- **ProfileIn**: interest tags, qualifications, nation, `automation_worry` (0 to 1), free text. **RecommendationOut**: picks (max 3), first-idea components, hedge, roadmap, notices, explanation.
- ML artefacts (occupations, history, hedges, backtest, fit, crises, sources, career_texts) are defined by `packages/ml/schemas/ml_artefacts.schema.json` and documented in `packages/ml/CONTRACTS.md`.
- No database. No server-side user data.

## External services and config
| Service | Used for | Config (env var names only) |
|---|---|---|
| Adzuna API | Live job-advert counts (optional; snapshot fallback) | `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` |
| OpenAI-compatible or Anthropic LLM | Guide answers and explanation wording (optional; template fallback) | `LLM_ENABLED`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_API_KEY_2`, `LLM_MODEL`, `ANTHROPIC_API_KEY`, `GUIDE_CACHE`, `GUIDE_CACHE_DIR` |
| Google Gemini TTS | Read-aloud for guide answers (optional) | `TTS_MODEL`, `TTS_CACHE_DIR`, TTS key names in `apps/web/api/tts.py` |
| Rate limiter (in process) | Per-IP limits for `/api/guide` and `/api/tts` | `GUIDE_RATE_LIMIT`, `TTS_RATE_LIMIT`, `RATE_LIMIT_WINDOW_S`, `TRUSTED_PROXY_HOPS` |
| Model budget (in process, `apps/web/api/budget.py`) | Global per-minute and per-day caps on paid model calls | `LLM_BUDGET_PER_MINUTE`, `LLM_BUDGET_PER_DAY`, `TTS_BUDGET_PER_MINUTE`, `TTS_BUDGET_PER_DAY` |
| Snapshots and ML artefacts | Evidence data | `AVENIR_SNAPSHOT_DIR`, `PATHFINDER_ML_DIR` |
| BGE matcher service (optional, offline-capable) | Semantic matching of free text to careers | `MATCHER_MODEL`, `MATCHER_MIN_SCORE`, `MATCHER_MIN_MARGIN` |
| Cluster sync (developer only) | rsync raw data and snapshots | `CLUSTER_HOST`, `CLUSTER_PATH` in `.env` |

## Running and deploying
- **Local:** `bash scripts/setup.sh` (set `AVENIR_SETUP_PYTHON` if `python3` is older than 3.12), then `node scripts/run-app.mjs --production` on http://127.0.0.1:4175. Dev mode: `npm --prefix apps/web run dev` (Vite on 4175, proxies `/api` to 127.0.0.1:8015) plus `npm --prefix apps/web run api` (uvicorn on 8015). `make run` starts only the canonical API on 8000.
- **Docker:** `docker compose up --build` serves the app on 4175; the `api-only` profile runs `services/api` on 8000.
- **Render:** `render.yaml` builds `apps/web/Dockerfile` as a free web service with `/health`; no secrets required. CI proves the image works with `--network none` (`scripts/smoke-production.sh`). The public demo runs at https://avenir-zm41.onrender.com ([DEPLOY.md](DEPLOY.md)).

## Known limits
- Rate limits are in memory and per process; behind Render's proxy `TRUSTED_PROXY_HOPS=3` picks the client address (`render.yaml`, issue #13).
- Startup fails fast on a malformed snapshot file (intended: CI, the smoke test and the health check stop it going live). Missing files fall back to mocks or are reported as missing.
- In production the catalogue and routes are missing by design (`product_data.py` strips mock data), so `/api/v1` roadmaps have no routes, and with no `shortage` metric market-risk confidence is downgraded for every career.
- Render's free tier sleeps when idle (slow first request) and has an ephemeral disk, so caches do not survive a restart.
- The offline data pipeline is not reproducible end to end: the manifest lock (checked by `make data-check`) holds checksums only for the two committed sources because no raw download is kept, the ASHE fetch and parse steps disagree on folder names, the ILO step does not match its documented source, the Occupations in Demand parser is missing (so no career has a `shortage` metric), and offline build dependencies are undeclared. Runtime is deterministic, but the committed snapshots are the only trusted copy.
- Interest affinities and occupation mappings are preliminary; matcher evaluation uses synthetic labels.
- The frontend's types are hand-written and drift from the backend; the committed `openapi.json` covers only `/api/v1`, not the `/api/*` endpoints the UI calls.
- The plan lives only in the browser: no accounts and no cross-device sync.
