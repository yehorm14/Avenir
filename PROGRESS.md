# Progress

## Current state
- **As of:** 2026-12-15
- **Branch status:** `main` = last owner-approved release; `dev` = integration (created by `/dev-team:start-lead` if missing).
- **Goal:** portfolio maintenance: working, presentable, no new features, data snapshots frozen; hosted demo keys-free (ADR-005).
- **Health:** `make check` green (761 Python and 78 JS tests, lint, build, secret scan); main risks are hosted-demo safety and an unreproducible data pipeline (see `docs/onboarding/DIAGNOSIS.md`)
- **Next up:** first sprint (advisor ranks 1 to 5): #33, one private security item, CI on dev and task branches (P5), keys-free hosted demo (#13, #3), dependency lock (P2)

## Session log (newest first)

### 2026-12-15: Onboarding
- **Done:** documentation created (`CLAUDE.md`, `docs/architecture.md`, `docs/engineering.md`, five retroactive ADRs); diagnosis written; four open issues triaged (all keep, #3 partly done); 15 new issues proposed, cut to 8 plus 3 parked after the senior advisor review; baseline `make check` passed in 20 s after setting `AVENIR_SETUP_PYTHON`. Security findings shared privately with the owner.
- **In progress:** none.
- **Blocked:** none.
- **Decisions:** [ADR-001](docs/decisions/ADR-001-single-fastapi-process-two-api-layers.md), [ADR-002](docs/decisions/ADR-002-committed-snapshots-no-database.md), [ADR-003](docs/decisions/ADR-003-rule-based-ranking-llm-explanations-only.md), [ADR-004](docs/decisions/ADR-004-shared-versioned-contract-package.md), [ADR-005](docs/decisions/ADR-005-render-docker-no-accounts-browser-plan.md)
- **Next session:** run `/dev-team:start-lead`; start with #33 and P5.
