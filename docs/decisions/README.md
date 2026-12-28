# Architecture decision records

| ADR | Title | Status | Date |
|---|---|---|---|
| [ADR-001](ADR-001-single-fastapi-process-two-api-layers.md) | One FastAPI process with a canonical API and an experience layer | accepted | 2026-12-15 |
| [ADR-002](ADR-002-committed-snapshots-no-database.md) | Committed JSON snapshots instead of a database, with offline fallback | accepted | 2026-12-15 |
| [ADR-003](ADR-003-rule-based-ranking-llm-explanations-only.md) | Rule-based career ranking; LLM only for checked explanations | accepted | 2026-12-15 |
| [ADR-004](ADR-004-shared-versioned-contract-package.md) | A shared, versioned contract package and response envelope | accepted | 2026-12-15 |
| [ADR-005](ADR-005-render-docker-no-accounts-browser-plan.md) | Single Docker image on Render, no accounts, plan stored in the browser | accepted | 2026-12-15 |
| [ADR-006](ADR-006-uv-lock-for-python-dependencies.md) | Lock Python dependencies with uv.lock, install them with pip | accepted | 2026-12-16 |
| [ADR-007](ADR-007-own-webgl2-code-for-the-crowds.md) | Draw the crowds and the glass with our own small WebGL code | proposed | 2026-12-28 |

Status is one of: proposed, accepted, superseded by ADR-NNN, rejected.
New ADRs use `ADR-template.md`. Number them in order: `ADR-001-short-title.md`.
