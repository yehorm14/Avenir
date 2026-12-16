# Avenir

[![Check](https://github.com/yehorm14/avenir/actions/workflows/check.yml/badge.svg)](https://github.com/yehorm14/avenir/actions/workflows/check.yml)
![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-3776AB?logo=python&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-React%20%2B%20Vite-3178C6?logo=typescript&logoColor=white)

A career decision tool for UK school leavers: it compares Computer Science and Finance careers using real UK pay, employment and automation data, then builds a plan.

![Avenir home screen: short headline, discover, compare, save and export journey, and a sample evidence comparison with sources and years](docs/images/home.png)

## Try the demo

**Live demo: [avenir-zm41.onrender.com](https://avenir-zm41.onrender.com)** (Render free plan: the first visit after a quiet spell can take about a minute while the app wakes up). Choose **Use Amira’s example profile** on Home for a guided walkthrough.

[Watch the recorded walkthrough or view the screenshots](docs/demo/README.md). The app compares careers, shows where the evidence came from and saves a plan locally while external sources are unavailable.

To run it yourself, [run Avenir locally](#run-locally), then choose **Use Amira’s example profile** on Home. It is clearly labelled as sample data, needs no account, personal details or provider keys, and walks you from the quiz answers to career matches, the evidence comparison (with sources and years visible) and a plan. The plan is stored only in your browser; **Start a fresh session** in the example banner clears it. **Try a sample comparison** goes straight to the Computer Science comparison.

## Why it is useful

- Every pay and job figure shows its ONS source, year and caveats.
- Automation exposure sits next to pay and job trend, labelled as research, not a job-loss forecast.
- The outcome is a saved plan with a route and next actions, not a score.

## Features

- Evidence dashboards for Computer Science and Finance: pay history, jobs, 2022-2025 trend, automation exposure, starting-pay guides.
- Compare tab that weighs pay against employment trend and suggests a first role.
- My plan: route, reasons and actions saved in the browser, downloadable as HTML.
- Jobs directory of 412 occupation profiles and a quiz matching interests to 20 roles.
- Career chatbot answering from the app's data, with sources.
- Historical backtest of simple rules, including failed checks.
- Pull-the-plug harness that disables live sources to show the snapshot fallback.

## How it works

One FastAPI process serves the React app and the APIs, all using an `{ok, data, error, meta}` envelope with source status.
Decision rules are plain functions in `packages/decision`; no LLM ranks careers.
The app serves committed ONS, ILO and ESCO snapshots. Adzuna and LLM adapters (`packages/adapters`) have timeouts and snapshot or template fallbacks.
The chatbot uses an LLM only if a key is configured, and checks its numbers against the sources.
The canonical `/api/v1` decision API lives in `services/api`, and `apps/web/api` builds on it: it takes that app, adds the experience endpoints (using `packages/ml` and the Pathfinder backend), wraps them in the same envelope and serves the built React app.

## Repository layout

| Folder | What it is |
|---|---|
| `apps/web` | The shipped app: React frontend and the web API (`apps/web/api`) that serves it |
| `services/api` | Canonical `/api/v1` decision API |
| `packages/` | Decision rules, ML, contracts, adapters and ETL |
| `data/`, `snapshots/` | Source manifest and committed data snapshots |
| `prototypes/` | Hackathon experiments, not the product and not a deployed service of their own; see [prototypes/README.md](prototypes/README.md) |

## Tech stack

- Backend: Python 3.12+, FastAPI, Pydantic
- Frontend: React, TypeScript, Vite
- Data: JSON snapshots (ONS ASHE, CPIH, ILO WP140, ESCO), CSV curation
- Tooling: pytest, Ruff, Prettier, Node test runner, GitHub Actions, Docker

## Run locally

```sh
bash scripts/setup.sh
node scripts/run-app.mjs --production   # http://127.0.0.1:4175
```

Needs Python 3.12+ and Node 20+. If `python3` is older than 3.12, point setup at a newer one: `AVENIR_SETUP_PYTHON=/path/to/python3.12 bash scripts/setup.sh` (or install one with [uv](https://docs.astral.sh/uv/): `uv python install 3.12`, then pass the path `uv python find 3.12` prints).

Ports: the production launcher serves everything on 4175. Development mode (`node scripts/run-app.mjs` without `--production`, or `npm --prefix apps/web run dev` plus `npm --prefix apps/web run api`) runs Vite on 4175 and the assembled API on 8015, which Vite proxies. `make run` is different: it starts only the standalone `/api/v1` API (`services/api`) on 8000, without the web app or the experience routes.

No keys required; optional settings are in `.env.example`. Docker and Render: [docs/DEPLOY.md](docs/DEPLOY.md).

## Updating dependencies

Python versions are locked in `uv.lock` (with hashes) and installed with pip by `scripts/install-python-deps.sh`, which setup, CI and both Dockerfiles use ([ADR-006](docs/decisions/ADR-006-uv-lock-for-python-dependencies.md)). With [uv](https://docs.astral.sh/uv/) 0.11.32 installed:

```sh
uv lock --upgrade-package fastapi   # update one package (or: uv lock --upgrade)
uv lock                              # after editing pyproject.toml
bash scripts/install-python-deps.sh .venv/bin/python dev data
```

Commit `uv.lock`. CI fails if it does not match `pyproject.toml`. Dependabot opens weekly PRs for `uv.lock` and `apps/web/package-lock.json`. The heavy ML matcher dependencies are an optional extra: `bash scripts/install-python-deps.sh .venv/bin/python dev data matcher`.

## Tests

Run `make check` for Python and Node tests, lint, the production build and the secret scan. CI also runs the signed-out career journey in Chromium. After local setup and a production build, run it with:

```sh
npm --prefix apps/web exec -- playwright install --only-shell chromium
npm --prefix apps/web run test:browser
```

## Team and my role

Avenir was built at GUTS 2026 (Glasgow, October 2026) by a team of five for the BlackRock challenge. This repository is my maintained copy of the project.

| Teammate | Main areas (by commit history) |
| --- | --- |
| [Illia (iluha2vuha)](https://github.com/iluha2vuha) | React frontend (`apps/web`) |
| [Yehor Mykhailov (yehorm14)](https://github.com/yehorm14) | API contract, ETL and data pipeline, live adapters, integration |
| [Nazar (Nazar818)](https://github.com/Nazar818) | FastAPI service (`services/api`) and decision rules (`packages/decision`) |
| [Arsenii Harbar (z1nare)](https://github.com/z1nare) | ML evidence pipeline (`packages/ml`, `snapshots/ml`) and frontend work |
| [Max (maksymkhomitskyi)](https://github.com/maksymkhomitskyi) | Pathfinder game prototype (`prototypes/pathfinder-game`) |

My part:

- Owned the API contract (`packages/contracts`): the versioned `{ok, data, error, meta}` schemas, vocabulary and mocks that let the frontend, backend and ML work in parallel.
- Built the ETL and data pipeline (`packages/etl`, `scripts/fetch`, `data/manifest.yaml`) that turns ONS, ILO and ESCO sources into the committed snapshots.
- Built the live adapters (`packages/adapters`): Adzuna with snapshot fallback, and LLM explanations with template fallback.
- Wrote the pull-the-plug demo harness (`scripts/demo`) and the frontend handoff docs (`docs/frontend`).
- Did most of the integration and merging across the four other workstreams.

Since the hackathon I have maintained this copy, fixed cold-install issues, and added tests and CI, including a production container check that verifies the app and its evidence snapshots with external networking disabled. I also added the public walkthrough of the comparison and browser-saved plan.

## Licence

Code: MIT, see [LICENSE](LICENSE). The data keeps its own licence; see below.

## Data sources and licences

Avenir serves committed snapshots. Every source it serves is open data that may be republished with credit; Adzuna is the exception and is only called live, under its API terms, when keys are set. Terms were checked on 16 December 2026; [docs/data-sources.md](docs/data-sources.md#licence-check-16-december-2026) has the details and links.

| Source | Used for | Licence |
| --- | --- | --- |
| ONS: ASHE Table 14, CPIH, SOC relationship tables and coding index, online job advert estimates, ad hoc 006998 | Pay, inflation, occupation codes, crisis window | [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| ONS Annual Population Survey via [Nomis](https://www.nomisweb.co.uk/home/copyright.asp) | Employment by occupation | Open Government Licence, Crown copyright (Nomis names no version) |
| Skills England / DfE: Occupations in Demand 2025; DfE, The impact of AI on UK jobs and training (2023) | Demand level, exposure cross-check | Open Government Licence v3.0 |
| National Careers Service job profiles | Starting salary guides | Open Government Licence v3.0 |
| ILO Working Paper 140, Gmyrek et al., 2025 | Automation exposure (adapted) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), © ILO |
| ESCO v1.2 (European Commission) | Occupation and skill descriptions | Commission reuse policy ([Decision 2011/833/EU](https://eur-lex.europa.eu/eli/dec/2011/833/oj)), attribution |
| O*NET 31.0 (USDOL/ETA) | Reference check of related careers only | [CC BY 4.0](https://www.onetcenter.org/license_db.html) |
| Discover Uni (HESA) | Links only; no data reproduced | [CC BY 4.0](https://www.hesa.ac.uk/kisdata) |
| Adzuna API | Live job ad counts, only when keys are set (not on the hosted demo) | [Adzuna API terms](https://developer.adzuna.com/docs/terms_of_service): show "Jobs by Adzuna" and link back |

> This is an adaptation of a copyrighted work of the International Labour Organization (ILO). This adaptation has not been prepared, reviewed or endorsed by the ILO and should not be considered an official ILO adaptation. The ILO disclaims all responsibility for its content and accuracy.
