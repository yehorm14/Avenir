# ADR-001: One FastAPI process with a canonical API and an experience layer

- **Status:** accepted
- **Date:** 2026-12-15
- **Advisor review:** Approve with changes (2026-12-15)

## Context
Recorded during onboarding. The repo has two Python API layers. `services/api` (`avenir_api.app:create_app`) is the canonical `/api/v1` decision API (14 routes, contract in `docs/contracts.md`, generated `docs/openapi.json`). `apps/web/api/application.py` builds on `create_app`, adds the experience endpoints the React app actually calls (`/api/bootstrap`, `/api/guide`, `/api/tts`, `/api/discovery`, `/api/matches` and others), wires offline ports (SnapshotAds, TemplateExplanation, KeywordSuggester), wraps every experience route in the same `ok()` envelope (`application.py:26-33`), adds security headers and rate limits, and serves the built SPA from `apps/web/dist` on the same origin. This came from the hackathon split: the contract let frontend, backend and ML work in parallel, and the web layer was added for the shipped journey.

## Decision
Ship one FastAPI process (`uvicorn api.application:app`) that serves both API layers and the static frontend, same-origin, with `services/api` kept as the reusable canonical core.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| One process, two layers (current) | One deploy, no CORS in production, canonical API reusable and contract-tested | Two route trees, two health endpoints and two CORS configs to keep consistent; committed `openapi.json` documents only `/api/v1`, not what the UI calls |
| Separate API and static hosting | Independent scaling | CORS, two deploys, more moving parts for a demo |
| Merge into one API package | One route tree | Large refactor; loses the contract boundary |

## Consequences
Easy to deploy and to run offline. The web layer also depends at runtime on `avenir_pathfinder` (packaged from `prototypes/pathfinder-game/backend`), the source of the UI's pathways, so that folder is not only a prototype. Harder: the frontend's real API surface (`/api/*`) is not in the committed OpenAPI file, `docs/frontend` describes `/api/v1` endpoints the UI no longer uses, and `apps/web/api` imports private helpers from `avenir_adapters`. Follow-ups are tracked in `docs/onboarding/issue-triage.md`.

## Advisor notes
Approved with changes: corrected "two envelopes" (there is one `ok()` envelope; `npm run api` runs the same app) and recorded that `avenir_pathfinder` under `prototypes/` is a runtime dependency. The single-process choice is right for a free-tier demo.
