# Issue triage: Avenir

_Date: 2026-12-15. Ranked by the senior advisor on 2026-12-15 (approve with changes)._

Security findings that could be exploited are not listed here; they were shared privately with the owner.

## Existing open issues
| # | Title | Verdict (keep / duplicate of # / stale / done) | Note |
|---|---|---|---|
| 3 | Publish a guided Avenir demo using bundled evidence snapshots | keep (partly done), rank 4 | The example flow is done: `apps/web/src/GuidedExample.tsx`, "Use Amira's example profile" and "Start a fresh session" in `App.tsx`/`Landing.tsx`, walkthrough in `docs/demo`; dependency #2 closed 2026-11-21. Remaining: deploy, verify and link a hosted URL. Should wait for #13, #33 and the private security items. Suggest narrowing the title to the hosted URL. The advisor folds former P1 into it: make the guide cache directory writable by the runtime user (one Dockerfile line) with a size cap, and add a CSP when the demo goes live. Ship keys-free (no LLM, TTS or Adzuna keys). |
| 13 | Set and confirm TRUSTED_PROXY_HOPS on the Render deploy | keep, rank 4 | Still true: `rate_limit.py:75` defaults to 0 and `render.yaml` sets only `PORT`. Needs a live deploy, so it pairs with #3. |
| 31 | Show a sourced career comparison before the mobile route menu | keep, rank 10 | Observed on `3fa1473`, which already includes #24; only dependency bumps since. UI ordering not re-measured during onboarding. |
| 33 | Keep personal career data out of the sample plan and its download | keep, rank 1 | Confirmed in code: the sample flow spreads existing preferences (`...p`, `App.tsx:264`) and navigates with no cancellation check after the awaited request (`App.tsx:252-284`). Blocks #3. |

No duplicates among open issues. Recently closed issues (#2 and others) were not re-triaged.

## Ranked backlog (senior advisor)
One list across existing issues, proposed issues and private security items. Private items are named only by their ID in `SECURITY-PRIVATE.md` (kept off GitHub).

| Rank | Item | Impact | Effort | Model | Reason |
|---|---|---|---|---|---|
| 1 | #33 Keep the sample plan separate from personal data | high | S | sonnet | Privacy bug for minors; confirmed at `App.tsx:264`; blocks #3 |
| 2 | Private item S2 | medium | S | sonnet | Closes an exposure before any key is added; tiny fix |
| 3 | #35 P5 CI on `dev` and task branches, format check, gitleaks (merges P4) | medium | S | haiku | Every later task branch needs CI; one file (`check.yml`) |
| 4 | #13 + #3 Keys-free hosted demo: confirm hops, writable guide cache, CSP, verify URL (merges P1) | high | M | sonnet | The portfolio goal; needs the owner on Render |
| 5 | #34 P2 Lock file, Dependabot for pip and npm, scipy in dev, audits (merges P3) | medium | M | sonnet | Unpinned deploys; skipped tests |
| 6 | Private items S5 + S6 | high if keys are set | M | sonnet, opus review | Gate for setting any paid key on the host |
| 7 | Private items S7 + S8 | medium | M | opus | Touches the evidence check, the product's core claim |
| 8 | #36 P11 Verify data licences (include `avenir_pathfinder` data) | medium | S | owner + haiku | Repo is already public |
| 9 | #37 P15 Docs drift (plus onboarding corrections) | low | S | haiku | Cheap |
| 10 | #31 Mobile comparison order | medium | S to M | sonnet | Re-measure first |
| 11 | #38 P14 Document decision weights (include `ranking.py`) | low | S | haiku | Supports the transparency claim |
| 12 | #39 P7 Risk confidence | low to medium | S | sonnet | Check reachability first |
| 13 | #40 P8 Manifest lock check | low | S | sonnet | Only if the pipeline will run again |
| 14 | #41 P13 Public adapter helpers | low | S | haiku | Filler |
| parked | P9, P10, P12 | low now | L | sonnet | Wait for the owner's data-refresh answer (P9, P10) and response models (P12) |

**First sprint (advisor):** ranks 1 to 5.

**Dropped or merged:** P1 merged into #3; P3 merged into P2; P4 merged into P5; P6 dropped (failing fast on a malformed snapshot is intended; at most improve the error message).

**Owner decisions (2026-12-15):** portfolio maintenance, no new features, data snapshots frozen, hosted demo keys-free. P9, P10 and P12 stay parked; P8 is low priority (kept at the owner's request). All 8 proposed issues approved for creation.

**What would change the ranking:** a commitment to refresh data raises P8 and P9 to medium; a real catalogue existing somewhere uncommitted makes P10 viable; if the demo must have paid keys on day one, ranks 6 and 7 move above 4.

## Proposed new issues (created 2026-12-15 as #34 to #41; parked ones not created)
Duplicates checked against #3, #13, #31 and #33 by title words and by file. Effort: S (under half a day), M (a day or two), L (more).

| Rank | Title | Labels | Impact | Effort | Model | Duplicates checked |
|---|---|---|---|---|---|---|
| 3 | #35 P5. Run CI on dev and task branches, check Python formatting and run gitleaks | dev-team, type:tech-debt | medium | S | haiku | none |
| 5 | #34 P2. Lock Python dependencies, turn on Dependabot for pip and npm, and declare scipy so skipped tests run | dev-team, type:tech-debt | medium | M | sonnet | none |
| 8 | #36 P11. Verify data source licences before the public demo | dev-team, type:docs | medium | S | haiku | related to #3, not a duplicate |
| 9 | #37 P15. Fix setup, deploy and frontend docs that drifted from the code | dev-team, type:docs | low | S | haiku | none |
| 11 | #38 P14. Document the decision weights and name the scoring constants | dev-team, type:docs | low | S | haiku | none |
| 12 | #39 P7. Lower risk confidence when only one side of the risk score is present | dev-team, type:bug | low | S | sonnet | none |
| 13 | #40 P8. Make the manifest lock detect changed or missing source files | dev-team, type:bug | low | S | sonnet | none |
| 14 | #41 P13. Replace private avenir_adapters imports in the web API with public helpers | dev-team, type:tech-debt | low | S | haiku | none |
| parked | P9. Align the ASHE and ILO build steps with how their sources are fetched | dev-team, type:bug | low now | L | sonnet | none |
| parked | P10. Restore the Occupations in Demand parser so careers get a shortage metric | dev-team, type:feature | low now | L | sonnet | none |
| parked | P12. Generate frontend API types from an OpenAPI schema that includes the experience endpoints | dev-team, type:tech-debt | low now | L | sonnet | none |

### Issue bodies
Each proposed issue, ready to paste (in rank order, parked last).

#### #34 P2. Lock Python dependencies, turn on Dependabot for pip and npm, and declare scipy so skipped tests run
**What and why**
`pyproject.toml` has only lower bounds and there is no lock file, so CI, local setup and the Docker image each resolve whatever is newest. A breaking FastAPI, Starlette or pandas release would break CI or the deploy without any change in the repo. Dependabot version updates cover only GitHub Actions.

**Acceptance criteria**
- [ ] A Python lock or constraints file (for example `uv.lock` or a hashed `requirements.lock`) is committed and used by `scripts/setup.sh`, CI and both Dockerfiles.
- [ ] `.github/dependabot.yml` adds `pip` (or `uv`) and `npm` (`/apps/web`) ecosystems, weekly, grouped for minor and patch updates.
- [ ] The three unreferenced `requirements.txt` files (`apps/web/api/`, `prototypes/pathfinder-game/backend/`) are removed or documented; `requirements-data.txt` is folded into an extra (see P3).
- [ ] `make check` passes with the locked versions; README explains how to update the lock.
- [ ] scipy (and numpy, pyarrow) are declared in an optional `data` extra installed by the dev setup, so `packages/ml/tests/test_backtest_tiers.py` runs and passes; torch and sentence-transformers go in a separate `matcher` extra that CI does not install.
- [ ] `pip-audit` and `npm --prefix apps/web audit` are run once and any findings are fixed or recorded.
- [ ] CI and the Docker image use the same Python minor version, or the difference is documented.
- [ ] An ADR records the lock tool choice.

**Evidence**
`pyproject.toml:6-18`; `.github/workflows/check.yml:26`; `.github/dependabot.yml:3`; `apps/web/Dockerfile:22`; `packages/ml/tests/test_backtest_tiers.py:5`; baseline "3 skipped". DIAGNOSIS.md Medium 5 and 6. (Merges former P3.)

**Suggested model:** sonnet

#### #35 P5. Run CI on dev and task branches, check Python formatting and run gitleaks
**What and why**
CI runs only for `main`, `codex/**` and pull requests into `main`, so the dev-team workflow (`dev` and `task/*` branches) gets no CI until a release PR. Gitleaks runs only when installed, and CI never installs it, so history is not scanned. `ruff format` runs only in pre-commit, and the browser test fails on a clean checkout because it needs a built `dist/`.

**Acceptance criteria**
- [ ] `check.yml` triggers on pushes to `dev` and `task/**` and on pull requests into `dev`.
- [ ] `make lint` (or a new `make format-check`) runs `ruff format --check .` and passes.
- [ ] `npm --prefix apps/web run test:browser` builds first or fails with a clear message when `dist/` is missing.
- [ ] CI runs gitleaks (pinned version, SHA-pinned action or checksum-verified binary) over the full history; `.gitleaksignore` stays the single allow-list and current history passes.
- [ ] The `secrets` Make target fails with a clear message in CI if gitleaks is missing, instead of skipping silently.
- [ ] The `check` job has a `timeout-minutes`.

**Evidence**
`.github/workflows/check.yml:3-7`; `.pre-commit-config.yaml`; `scripts/run-app.mjs:16-18`; `apps/web/playwright.config.mjs:8-9`; `Makefile` `secrets` target. DIAGNOSIS.md Medium 7. (Merges former P4.)

**Suggested model:** haiku

#### #36 P11. Verify data source licences before the public demo
**What and why**
Every `licence_checked_by` in `data/manifest.yaml` is empty. ESCO is marked "verify", serving stored Adzuna data as an offline fallback may be limited by the API terms, and Gemini-generated training statements and the packaged `avenir_pathfinder` pathway data need a terms check. The repository is already public, so this is live now. A public hosted demo (#3) should not ship with unchecked licences.

**Acceptance criteria**
- [ ] Each manifest source has `licence` confirmed and `licence_checked_by` and a date filled in, with a link to the terms.
- [ ] Any source that cannot be served publicly is removed from the demo or replaced, and the README Credits section matches.
- [ ] Findings are summarised in `docs/data-sources.md`.

**Evidence**
`data/manifest.yaml` (`licence_checked_by: ""` on all entries); `packages/ml/scripts/m1_gen_statements.py:24`; `packages/adapters/avenir_adapters/adzuna/source.py`. DIAGNOSIS.md Medium 12.

**Suggested model:** haiku (with the owner checking the terms)

#### #37 P15. Fix setup, deploy and frontend docs that drifted from the code
**What and why**
Several docs no longer match the code: setup fails when `python3` is older than 3.12 and the README does not mention `AVENIR_SETUP_PYTHON`; `docs/DEPLOY.md` says the app never reads `.env`, but the adapters load it outside Docker; the Vite dev proxy targets port 8015 while `make run` serves 8000; the prototype README names the wrong module.

**Acceptance criteria**
- [ ] README "Run locally" documents `AVENIR_SETUP_PYTHON` (and uv as an option).
- [ ] `docs/DEPLOY.md` states when `.env` is read (local adapters) and when not (Docker).
- [ ] The dev ports are consistent across `vite.config.ts`, `package.json` `api`, `Makefile run` and the docs, or the difference is documented.
- [ ] `prototypes/pathfinder-game/README.md` names `avenir_pathfinder`.

**Evidence**
`scripts/setup.sh:14-27`; `docs/DEPLOY.md` "Optional environment variables"; `packages/adapters/avenir_adapters/registry.py:20-51`; `apps/web/vite.config.ts:9, 15`; `Makefile` `run`. DIAGNOSIS.md Low.

**Suggested model:** haiku

#### #38 P14. Document the decision weights and name the scoring constants
**What and why**
The ranking weights and thresholds (expected return 0.5/0.2/0.3, market risk 0.5/0.35/0.15, automation-worry weight 0.2 + 0.6, fit 0.8 + 0.2 head start, eligibility threshold, risk floor) are inline numbers, and the spec referenced by `packages/decision/README.md` is not in the repo. The main journey's own ranker (`apps/web/api/ranking.py`) has its own constants. Users are told the ranking is transparent; the rules should be readable.

**Acceptance criteria**
- [ ] Each constant in `packages/decision` and `apps/web/api/ranking.py` is a named module-level value with a one-line reason.
- [ ] `packages/decision/README.md` (or `docs/decision-rules.md`) explains each component, its weights and thresholds, and links the code.
- [ ] Scores are unchanged (existing tests pass).

**Evidence**
`packages/decision/avenir_decision/components.py:99, 112, 115-118`; `fit.py:45, 49`; `picks.py:50`. DIAGNOSIS.md Low.

**Suggested model:** haiku

#### #39 P7. Lower risk confidence when only one side of the risk score is present
**What and why**
The risk component combines market risk and disruption risk. When one side is missing, the result keeps the confidence of the side that is present, so a career can show "high" risk confidence from half the inputs. The module docstring says missing inputs lower confidence.

**Acceptance criteria**
- [ ] When either market risk or disruption risk is missing, the risk component's confidence is lowered by one level (or the documented rule), and the reason is visible in the component.
- [ ] Unit tests cover market-only, disruption-only and both-present cases.
- [ ] No change to scores when both sides are present (existing tests pass).
- [ ] Note in the PR whether any current career has one side missing (reachability).

**Evidence**
`packages/decision/avenir_decision/components.py:4-5, 118-123`; `packages/decision/tests/test_components.py:135`. DIAGNOSIS.md Medium 6.

**Suggested model:** sonnet

#### #40 P8. Make the manifest lock detect changed or missing source files
**What and why**
`data/manifest.lock.json` lists 8 of 18 sources, all empty. `scripts/fetch/check_manifest.py` overwrites the lock from whatever is on disk and never compares, so a changed or partial download is never caught, though the docs and `sync_to_cluster.sh` tell people to compare it.

**Acceptance criteria**
- [ ] `make data-check` compares file hashes with the committed lock and exits non-zero on a mismatch or missing expected file; a separate flag (for example `--update`) rewrites the lock.
- [ ] The lock covers every manifest source that has files.
- [ ] Unit tests cover match, mismatch, missing and update modes with temporary files.
- [ ] `docs/data-sources.md` and `scripts/sync_to_cluster.sh` describe the new flow.

**Evidence**
`data/manifest.lock.json`; `scripts/fetch/check_manifest.py:30-45`; `scripts/sync_to_cluster.sh:14`. DIAGNOSIS.md High 2.

**Suggested model:** sonnet

#### #41 P13. Replace private avenir_adapters imports in the web API with public helpers
**What and why**
`apps/web/api` imports `_canon` from `avenir_adapters.llm.writer` and the private `_deadline` module. A refactor inside the adapters package can break the web API with no warning.

**Acceptance criteria**
- [ ] `avenir_adapters` exports public names for the canonicalisation and deadline helpers (for example `canon_number`, `call_with_deadline`).
- [ ] `apps/web/api/guide_claims.py`, `evidence_pack.py`, `tts.py` and `guide_llm.py` import only public names.
- [ ] A grep in CI or a test fails on `from avenir_adapters.* import _` in other packages.
- [ ] All tests pass.

**Evidence**
`apps/web/api/guide_claims.py:16`; `apps/web/api/evidence_pack.py:17`; `apps/web/api/tts.py:38`; `apps/web/api/guide_llm.py:30-31`. DIAGNOSIS.md Medium 8.

**Suggested model:** haiku

#### P9. Align the ASHE and ILO build steps with how their sources are fetched
**What and why**
`ons_ashe.py` unzips each edition into `data/raw/ashe/<edition>/` (for example `2024revised`), but `ashe_parse.py` expects `<year>_<edition>` and calls `int()` on the first part, so the documented chain fails. The ILO step parses HTML from `data/raw/ilo_exposure/`, while the manifest says to hand-extract Annex A1 from the WP140 PDF into `data/curated/ilo_exposure.csv`.

**Acceptance criteria**
- [ ] The ASHE fetch and parse steps agree on one folder layout, with a test that runs the parser on a fixture folder in that layout.
- [ ] The ILO step matches the manifest (or the manifest is corrected), with the input path documented once.
- [ ] `packages/ml/README.md` lists the rebuild steps in an order that works from a clean `data/raw`.
- [ ] Rebuilding does not change committed values beyond `generated_at` (document any real differences).

**Evidence**
`scripts/fetch/ons_ashe.py:5, 28-35`; `packages/ml/scripts/ashe_parse.py:64-67, 94`; `packages/ml/scripts/ilo_parse.py:18`; `data/manifest.yaml` (`ilo_genai_2025`). DIAGNOSIS.md High 2.

**Parked:** see the ranking notes. **Suggested model:** sonnet (effort L: the rebuild check needs raw data and the ML stack)

#### P10. Restore the Occupations in Demand parser so careers get a shortage metric
**What and why**
Mis-scoped as written: a parser alone changes nothing in production until curated rows are verified and a real catalogue is built (DIAGNOSIS.md Medium 4). `avenir_etl.build --oid` imports `avenir_adapters.occupations_in_demand.parse`, which does not exist, so the shortage metric is never built. Market risk gives shortage a 0.15 weight, which is always missing today. A new Occupations in Demand release was due in December 2026.

**Acceptance criteria**
- [ ] `avenir_adapters/occupations_in_demand/parse.py` provides `oid_shortage(path) -> dict[str, Metric]` with source, year, status and confidence, from the file `scripts/fetch/oid_demand.py` downloads.
- [ ] `python -m avenir_etl.build --oid <file>` succeeds; a test uses a small fixture CSV.
- [ ] Market risk uses the shortage value when present; tests cover present and missing.
- [ ] The source and its licence are in `data/manifest.yaml` and `docs/data-sources.md`.

**Evidence**
`packages/etl/avenir_etl/build.py:42`; `packages/adapters/avenir_adapters/occupations_in_demand/` (README only); `packages/decision/avenir_decision/components.py:112`. DIAGNOSIS.md High 2.

**Parked:** see the ranking notes. **Suggested model:** sonnet

#### P12. Generate frontend API types from an OpenAPI schema that includes the experience endpoints
**What and why**
The UI calls the `/api/*` experience endpoints, but `docs/openapi.json` covers only `/api/v1`, and the frontend types in `apps/web/src/types.ts` are hand-written and already drift (bootstrap fields typed `unknown`, missing `data_status` fields, duplicated `GuideProfile`). `DecisionReview.tsx` also bypasses the shared `api()` helper.

**Acceptance criteria**
- [ ] An exported OpenAPI file covers the assembled app (`/api/*` and `/api/v1/*`), with a staleness test like `test_openapi.py`.
- [ ] TypeScript types are generated from it (committed or built), and `types.ts` uses them for API shapes.
- [ ] `DecisionReview.tsx` uses `api()` from `store.ts`.
- [ ] `docs/frontend/README.md` describes the endpoints the UI actually calls and the correct dev ports.
- [ ] `npm --prefix apps/web run build` and all tests pass.

**Evidence**
`apps/web/src/types.ts:131, 146-158`; `apps/web/api/main.py:266-297`; `docs/frontend/README.md:9-11`; `apps/web/src/DecisionReview.tsx:144-160`. DIAGNOSIS.md Medium 7.

**Parked:** see the ranking notes. **Suggested model:** sonnet (effort L: about 11 experience endpoints need response models first)

## Not proposed
- Security items: shared privately with the owner; to be fixed without public issues.
- Former P6 (degrade on a malformed snapshot): dropped by the advisor; failing fast is intended.
- Retiring `prototypes/pathfinder-game/backend/app/`, a Python type checker, ESLint, coverage measurement, digest-pinned base images: worth doing, lower value; listed in DIAGNOSIS.md Low for later.
- Personalising the hedge: an open product question for the owner first.
