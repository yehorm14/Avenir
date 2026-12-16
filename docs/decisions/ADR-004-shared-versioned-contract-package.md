# ADR-004: A shared, versioned contract package and response envelope

- **Status:** accepted
- **Date:** 2026-12-15
- **Advisor review:** Approve with changes (2026-12-15)

## Context
Recorded during onboarding. `packages/contracts` (`avenir_contracts`) owns the Pydantic models, vocabulary, the `Metric` shape (value, source, as_of, status, confidence, flags), the `{ok, data, error, meta}` envelope, the data loader and the ports (`TagSuggester`, `AdsSource`, `ExplanationWriter`) with offline defaults. Models we own are strict (`extra="forbid"`); mirrors of ML artefacts are loose (`extra="ignore"`). Generated examples and `docs/openapi.json` have staleness tests. The contract is v2.1 (`docs/contracts.md`).

## Decision
All Python layers share one contract package; every response uses the envelope with per-source status; contract changes go in their own PR.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Shared contract package (current) | One source of truth, parallel work, drift tests | Frontend types in `apps/web/src/types.ts` are hand-written and already drift |
| Per-service models | Local freedom | Drift between API, ML and UI |

## Consequences
Backend drift is caught by tests. Frontend drift is not. The experience endpoints return untyped `dict` (`apps/web/api/main.py:240-328`), so they need response models before TypeScript types can be generated from an OpenAPI schema.

## Advisor notes
Approved with changes: generated frontend types need response models for the experience endpoints first (about 11 endpoints), so that work is larger than it looked; fixed a typo.
