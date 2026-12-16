# ADR-003: Rule-based career ranking; LLM only for checked explanations

- **Status:** accepted
- **Date:** 2026-12-15
- **Advisor review:** Approve with changes (2026-12-15)

## Context
Recorded during onboarding. There are two rule-based rankers: the main journey (`/api/matches`, `/api/discovery`) uses `apps/web/api/ranking.py` and `discovery.py`, and the Decision review screen uses `packages/decision` through `/api/v1/recommendations`. `packages/decision` ranks careers with pure, deterministic functions: fit from interest affinities, percentile-ranked expected return and risk components, then ambitious, safe and balanced picks, a hedge and a roadmap (`recommend()` in `recommend.py`). No I/O, no network, no LLM (`packages/decision/README.md`). An LLM is optional and only rewrites the explanation or answers the guide chatbot; its text is accepted only if it passes checks (required notices verbatim, every number must appear in the allowed evidence, banned phrases), otherwise the template text is used (`avenir_adapters/llm/writer.py`, `apps/web/api/guide_claims.py`).

## Decision
Keep ranking in transparent, testable rules over sourced metrics. Use LLMs only for wording, behind evidence checks and a template fallback.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Pure rules + checked LLM text (current) | Explainable, deterministic, testable, works with no keys, no hallucinated figures | Weights and thresholds are hand-set magic numbers and not documented outside the code |
| ML or LLM ranking | Can learn preferences | Opaque to a school leaver, hard to test, needs labelled outcomes the project does not have |

## Consequences
Every recommendation can be traced to metrics and rules. The weights in `components.py`, `fit.py`, `picks.py` and `apps/web/api/ranking.py` should be documented and named; changing them is a product decision.

## Advisor notes
Approved with changes: the decision is right; scope corrected to name both rankers (`packages/decision` and `apps/web/api/ranking.py`).
