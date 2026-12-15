# ADR-002: Committed JSON snapshots instead of a database, with offline fallback

- **Status:** accepted
- **Date:** 2026-12-15
- **Advisor review:** Approve with changes (2026-12-15)

## Context
Recorded during onboarding. All evidence (ONS ASHE and CPIH, ILO WP140, ESCO, Skills England, HESA, Adzuna samples) is fetched by scripts in `scripts/fetch`, listed in `data/manifest.yaml` (the lock file `data/manifest.lock.json` exists but is empty), curated by `packages/etl` and `packages/ml`, and committed as JSON under `snapshots/ml` (with `snapshots/ml/mock` for tests). No real catalogue or routes file is committed (only `snapshots/mock/`), because no curated row is verified yet; production strips the mock data and reports both as missing. Pathway data lives in a second store, the packaged `avenir_pathfinder` data, outside `snapshots/` and the manifest. `avenir_contracts.data.load_data` reads them once at startup into an in-memory `AvenirData`. There is no database. Live sources (Adzuna, LLM, TTS) are optional and fall back to snapshots or templates. CI runs the production image with `--network none` to prove this.

## Decision
Treat committed, versioned snapshots as the system of record at runtime, loaded into memory at startup, with every live source optional.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Committed snapshots (current) | Deterministic at runtime, reviewable in PRs, works offline and on a free host, no ops | Rebuild is not reproducible today (empty lock, mismatched steps); data refresh is a manual pipeline run; repo grows with data |
| Database (Postgres/SQLite) | Queries, incremental updates | Ops cost, migrations, no clear need at 412 occupations |
| Live APIs at request time | Always fresh | Fragile, rate limits, keys required, demo breaks offline |

## Consequences
Deterministic demos and tests; easy hosting. Startup fails fast on a malformed snapshot; this is intended, because CI, the offline smoke test and the health check stop a bad file going live. Harder: refreshing data needs the fetch and curation steps (some are manual browser downloads), and data quality checks must happen before commit. User data (the plan) is not stored server-side (see ADR-005).

## Advisor notes
Approved with changes: removed the claim that sources are pinned (the lock is empty) and the "reproducible" pro; recorded the missing real catalogue, the second data store and that fail-fast on a malformed snapshot is intended.
