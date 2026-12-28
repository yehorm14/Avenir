# Avenir

A career decision tool for UK school leavers: it compares Computer Science and Finance careers using sourced UK pay, employment and automation data, then builds a plan saved in the browser.

## Project goal
Portfolio maintenance (owner decision, 2026-12-15): keep the app working well and presentable. No new product features, and the data snapshots are frozen (the offline pipeline will not be rerun). Prefer fixes, tests, docs and polish. The hosted demo runs without LLM, TTS or Adzuna keys (ADR-005).

## Read first
- `PROGRESS.md`: where things stand and what is next. Read before doing anything.
- `docs/map.md`: what exists and where. Look here before writing anything new.
- `docs/features.md`: how to run the app and see each feature work.
- `docs/diagrams/`: what happens at runtime.
- `docs/architecture.md`: stack, configuration and known limits.
- `docs/engineering.md`: branch rules, testing, definition of done, security.
- `docs/decisions/`: architecture decision records (ADRs). Do not contradict an accepted ADR without a new one.
- `docs/contracts.md`: the `{ok, data, error, meta}` envelope and the `/api/v1` contract. Contract changes need their own PR.

## Commands
- Install: `bash scripts/setup.sh` (needs Python 3.12+ and Node 20+; if `python3` is older, set `AVENIR_SETUP_PYTHON=/path/to/python3.12+`)
- Run locally: `node scripts/run-app.mjs --production` (http://127.0.0.1:4175)
- Test (full suite, lint, build, secret scan): `. .venv/bin/activate && make check`
- Test (one area): `.venv/bin/python -m pytest packages/decision/tests` or `.venv/bin/python -m pytest apps/web/api/tests`; frontend: `npm --prefix apps/web test`
- Browser journey: `npm --prefix apps/web run build && npm --prefix apps/web run test:browser`
- Lint / format: `.venv/bin/ruff check .` and `npm --prefix apps/web run format:check`
- Regenerate the OpenAPI file after a `/api/v1` change: `.venv/bin/python -m avenir_api.export_openapi` (a test fails if it is stale)
- Everything that must pass before a merge: `devteam check` (settings in `.claude/dev-team.json`)

## Rules
- Never commit to or push `main` or `dev`. Work on `task/*` branches from `dev`, made with `devteam task new`.
- Test in stages: run the tests for what you changed first, the full suite once before review.
- No secrets in code, logs or commits. Config comes from environment variables (see `.env.example`). Never read `.env`.
- The app must keep working offline with no keys: every live adapter (Adzuna, LLM, TTS) needs a snapshot or template fallback. CI proves this with `scripts/smoke-production.sh` (`--network none`).
- Every figure shown to users carries its source, year and status. Never fill a missing value; keep it `None` and lower the confidence.
- Decision rules in `packages/decision` stay pure (no I/O, no network, no LLM).
- `packages/ml` is excluded from ruff and follows its owner's style.
- Keep changes scoped to the task. Note other problems as follow-ups instead of fixing them on the side.
- Dates as YYYY-MM-DD. No em dashes in docs.

## Workflow
This repo uses the dev-team plugin: `/dev-team:start-lead` to begin a session, `/dev-team:sprint` to work through the plan, `/dev-team:handoff` to end it. A builder works on `task/*`, a verifier runs the result, and the integrator merges it into `dev` through a pull request once it is tested with the newest `dev`. High-risk work waits for the owner to type `/dev-team:approve <task>`.
