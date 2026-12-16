# Progress

## Current state
- **As of:** 2026-12-16
- **Branch status:** `main` = last owner-approved release; `dev` = integration (created by `/dev-team:start-lead` if missing).
- **Goal:** portfolio maintenance: working, presentable, no new features, data snapshots frozen; hosted demo keys-free (ADR-005).
- **Health:** `make check` green on `dev` (Python, web and browser tests, lint and format check, build, gitleaks over full history); Python dependencies locked in `uv.lock` (ADR-006); Dependabot on for uv and npm
- **Next up:** owner merges the `dev` to `main` release PR; owner sets `TRUSTED_PROXY_HOPS` on Render (#13) and decides data licences (#36); follow-up: bump the stale ruff and gitleaks revs in `.pre-commit-config.yaml`

## Session log (newest first)

### 2026-12-16: Fix sprint (sections 1 to 4 of the fix list)
- **Done:** #35 CI on all branches plus gitleaks (#44); #33 sample plan no longer overwrites the student's own plan (#45); hosted demo hardening (#46, #47); #39 one-sided risk lowers confidence (#48); #40 data manifest lock check (#49); #37 setup and deploy docs (#50); #38 named scoring constants and `docs/decision-rules.md` (#51); #34 `uv.lock` with hash-checked installs and Dependabot (#52, ADR-006). Each PR had an independent review and green CI before merging into `dev`.
- **In progress:** release PR `dev` to `main`, waiting on the owner.
- **Blocked:** #13 needs the owner's Render settings; #36 needs the owner's licence decision.
- **Decisions:** [ADR-006](docs/decisions/ADR-006-uv-lock-for-python-dependencies.md)
- **Next session:** after the release merges, check the hosted demo still starts with the new Docker lock stage.

### 2026-12-15: Onboarding
- **Done:** documentation created (`CLAUDE.md`, `docs/architecture.md`, `docs/engineering.md`, five retroactive ADRs); diagnosis written; four open issues triaged (all keep, #3 partly done); 15 new issues proposed, cut to 8 plus 3 parked after the senior advisor review; baseline `make check` passed in 20 s after setting `AVENIR_SETUP_PYTHON`. Security findings shared privately with the owner.
- **In progress:** none.
- **Blocked:** none.
- **Decisions:** [ADR-001](docs/decisions/ADR-001-single-fastapi-process-two-api-layers.md), [ADR-002](docs/decisions/ADR-002-committed-snapshots-no-database.md), [ADR-003](docs/decisions/ADR-003-rule-based-ranking-llm-explanations-only.md), [ADR-004](docs/decisions/ADR-004-shared-versioned-contract-package.md), [ADR-005](docs/decisions/ADR-005-render-docker-no-accounts-browser-plan.md)
- **Next session:** run `/dev-team:start-lead`; start with #33 and P5.
