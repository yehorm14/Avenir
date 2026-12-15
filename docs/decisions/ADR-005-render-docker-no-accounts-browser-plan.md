# ADR-005: Single Docker image on Render, no accounts, plan stored in the browser

- **Status:** accepted
- **Date:** 2026-12-15
- **Advisor review:** Approve with changes (2026-12-15)

## Context
Recorded during onboarding. `apps/web/Dockerfile` builds the React app in a Node stage and runs the FastAPI app as a non-root user on `$PORT`. `render.yaml` defines a free-plan Docker web service with `/health` as the health check and no secrets. There are no user accounts: the quiz answers, saved opportunities, notes and plan live in `localStorage` (`avenir.v1`, `apps/web/src/store.ts`) and the plan exports as an HTML file. Public endpoints that cost money (`/api/guide`, `/api/tts`) are rate-limited per IP in memory (`apps/web/api/rate_limit.py`). No hosted URL is verified yet (issue #3). Render's free tier sleeps when idle (slow first request) and has an ephemeral disk, so the guide and TTS disk caches are lost on every restart.

## Decision
Deploy one stateless container with no accounts and no server-side personal data; keep the user's plan only in their browser. The hosted demo runs with no LLM, TTS or Adzuna keys (template guide answers, browser speech, snapshot job data) until a global budget on paid calls exists. Confirmed by the owner on 2026-12-15.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Stateless container, browser storage (current) | No personal data on the server, free hosting, simple | No cross-device sync; in-memory rate limit resets on restart and needs the right `TRUSTED_PROXY_HOPS` behind Render's proxy |
| Accounts + database | Sync, history | GDPR duties for minors' data, ops cost |

## Consequences
Privacy by design for school leavers. Rate limiting depends on correct proxy configuration (issue #13) and only works for a single instance. The guided sample must not mix with the user's own stored plan (issue #33).

## Advisor notes
Approved with changes: the advisor recommends adding an explicit decision that the hosted demo runs with no LLM, TTS or Adzuna keys (as `render.yaml` already is) until a global budget on paid calls exists. The owner confirmed the keys-free demo on 2026-12-15.
