# Engineering policy

## Branches
- `main`: releases only. Changed only by the owner merging a pull request.
- `dev`: integration. `devteam merge` lands a task here through a pull request, after it passed together with the newest `dev`.
- `task/<issue>-<slug>`: one branch per task, created from `dev`, one implementer each.
- CI (`.github/workflows/check.yml`) runs on pushes to `main`, `dev`, `task/**` and `codex/**` and on pull requests into `main` and `dev`.

## Definition of done
A task is done when all of these hold:
1. Every acceptance criterion is met and has a test that proves it.
2. The full test suite passes on the task branch and again on `dev` after the merge.
3. A verifier that did not build it ran the app and recorded a pass. High-risk work also has a second review and the owner's approval.
4. Docs are updated where behaviour, commands or architecture changed (including `docs/openapi.json` for any `/api/v1` change).
5. The linked issue is updated (checklist ticked or comment with the evidence).

## Testing (staged)
- During work: run only the tests for the area being changed, for example `.venv/bin/python -m pytest packages/decision/tests`, `.venv/bin/python -m pytest apps/web/api/tests` or `npm --prefix apps/web test`.
- Before review: run the full suite once: `. .venv/bin/activate && make check`.
- UI changes in the main journey: also run `npm --prefix apps/web run test:browser` after a build.
- A fix to a failing stage reruns that stage, not everything.
- New behaviour gets a test; a bug fix gets a regression test that failed before the fix.
- Tests never touch the network. `apps/web/api/tests/conftest.py` clears model keys and blocks `requests.post`; ETL and ML tests fake `requests.get`. Keep it that way.

## Code standards
- **Python 3.12+**, packages under `packages/*`, `services/api` and `apps/web/api`, installed in editable mode by `scripts/install-python-deps.sh` (hash-checked versions from `uv.lock`, see [ADR-006](decisions/ADR-006-uv-lock-for-python-dependencies.md)). Module names are `avenir_*` (plus `pathfinder_ml` and the legacy `avenir_pathfinder`).
- **Lint:** Ruff (`ruff.toml`): rules E, F, I, B, UP; line length 130; `packages/ml`, `data` and `snapshots` excluded. `make lint` also runs `ruff format --check .` (fix with `ruff format .`). Pre-commit also runs `ruff-format`, gitleaks and a 1 MB large-file check (`pip install pre-commit && pre-commit install` to enable locally).
- **Models:** Pydantic v2. Models we own are strict (`extra="forbid"`); mirrors of ML artefacts are loose (`extra="ignore"`). Validate inputs with field constraints (SOC is `^\d{4}$`, bounded string lengths).
- **API responses:** always the `{ok, data, error, meta}` envelope from `avenir_contracts.envelope` / `avenir_api.envelope`, with source status in `meta`. No tracebacks to clients.
- **Missing data:** `Metric.value = None` means missing; never invent a value. Each metric has `source`, `as_of`, `status` and `confidence`.
- **Adapters:** live calls only in `packages/adapters`, each with a deadline, circuit breaker and snapshot or template fallback. Import public names only; do not import `_`-prefixed helpers across packages.
- **Frontend:** React 19 + TypeScript (strict) + Vite 8, plain CSS files per component, hash routing in `App.tsx`, all API calls through `api()` in `src/store.ts`. Format with Prettier (`npm --prefix apps/web run format`). Unit tests use `node:test` in `apps/web/tests`; browser tests use Playwright in `apps/web/browser`.
- **Commits:** imperative sentence-case subjects describing the outcome (for example "Rate-limit the public guide and text-to-speech endpoints"), one PR per change, squash-merged with the PR number.

## Security
- No secrets in the repo. Use environment variables and keep `.env.example` current. `make secrets` runs `scripts/check_secrets.py` and a gitleaks scan of the full git history. Locally gitleaks is skipped with a note if it is not installed; in CI it is installed at a pinned, checksum-verified version and a missing binary fails the build. `.gitleaksignore` is the only allow-list.
- Validate all external input. Parameterised queries only.
- Auth and permission checks on every protected route. The app is public and has no accounts; any endpoint that changes process-wide state or costs money (LLM, TTS) needs a rate limit or must not be exposed.
- New dependencies need a reason in the PR and, if runtime, an ADR. Declare every import in `pyproject.toml` (optional extras `data` and `matcher` for ML dependencies) and run `uv lock` so `uv.lock` matches.
- This repository is public: exploitable findings are reported to the owner privately, never in issues or committed docs.

## Review
- The reviewer checks correctness, security, tests, conventions and docs, in that order.
- Two rejections of the same task escalate it (stronger model or split), per the lead playbook.

## Decisions
Architecture decisions are recorded as ADRs in `docs/decisions/` and reviewed by the senior advisor.
