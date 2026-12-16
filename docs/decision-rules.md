# Decision rules

How Avenir turns the evidence into scores. Every rule here is a pure function (no I/O, no network, no language model), and every weight and threshold is a named constant in the code linked below. Missing evidence is never filled: it is left out of a score and lowers that score's confidence. Ranks are 0 to 100 percentiles within the set of careers being compared, so a score says how a career compares with the others shown, not an absolute level.

There are two rankers. The main journey (the quiz, matches and plan) uses the simple three-weight ranker in `apps/web/api/ranking.py`. The `/api/v1` API uses the fuller component model in `packages/decision`.

## Main journey ranking (`apps/web/api/ranking.py`)

| Component | What it is | Constant |
| --- | --- | --- |
| Pay | Percentile of the published median pay | |
| Interest | Mean affinity of the student's interests with the career, times 100; neutral when no interests are chosen | `NEUTRAL_FIT` = 50 |
| Need | Percentile of the historical employee-job trend (higher growth ranks higher; not a forecast) | |

- The score is the weighted mean of the components that are present, using the student's three weights (`WEIGHT_KEYS`). All weights at zero means equal weights.
- With only one career holding a value, it sits at the midpoint (`SINGLE_VALUE_PERCENTILE` = 50).
- A reason names up to `REASON_MAX_TAGS` = 3 interests whose affinity is at least `REASON_AFFINITY_THRESHOLD` = 0.5.

## Component model (`packages/decision`)

All risk components are 0 to 100, where higher means riskier.

### Fit ([fit.py](../packages/decision/avenir_decision/fit.py))
- Fit = mean interest affinity x (`HEAD_START_BASE` 0.8 + `HEAD_START_SHARE` 0.2 x head start) x 100. Interest decides most of the fit; qualifications already held add up to a fifth, so a student without the subjects yet is not ruled out.
- Head start is the share of the career's entry subjects held, using the best level per subject: Higher, Advanced Higher or A level count `FULL_CREDIT` 1.0; National 5 or GCSE count `HALF_CREDIT` 0.5. No entry subjects gives `NO_SUBJECTS_HEAD_START` 1.0.
- No interests gives `NEUTRAL_FIT` 50 at low confidence. `HIGH_CONFIDENCE_MIN_INTERESTS` = 3 or more interests give high confidence; fewer give medium.

### Expected return ([components.py](../packages/decision/avenir_decision/components.py))
Weighted mean of percentiles (`EXPECTED_RETURN_WEIGHTS`): median pay 0.5, 90th percentile pay 0.2, real pay change over 10 years 0.3. Typical pay matters most.

### Market risk
Weighted mean (`MARKET_RISK_WEIGHTS`): demand trend 0.5 (falling demand ranks as riskier), crisis resilience 0.35 (mean of the four crisis measures, ranked so that more resilient careers rank as safer), shortage list 0.15 (`SHORTAGE_RISK_ON_LIST` 0 on the list, `SHORTAGE_RISK_OFF_LIST` 100 off it).

### Disruption risk
Percentile of ILO generative AI task exposure. Confidence drops one level when the exposure range is wider than `EXPOSURE_WIDE_SPREAD` = 0.2, and again when the UK (DfE) percentile and the ILO percentile differ by more than `UK_EXPOSURE_DISAGREEMENT` = 0.15. Exposure measures tasks, not the chance of losing a job.

### Risk
Weighted mean of market risk and disruption risk. The disruption share is `DISRUPTION_WEIGHT_BASE` 0.2 + `DISRUPTION_WEIGHT_PER_WORRY` 0.6 x the student's automation worry (0 to 1), so from 0.2 to 0.8. Confidence is the weaker of the two sides; when only one side has a score, risk uses that side and its confidence drops one level.

### Confidence ([confidence.py](../packages/decision/avenir_decision/confidence.py))
A component's confidence is the lowest confidence of its present inputs, lowered one level if any input is missing. Nothing present gives low.

### Picks ([picks.py](../packages/decision/avenir_decision/picks.py))
- Eligible careers have a return and a risk score and clear the fit gate: at least `FIT_RELATIVE` 0.5 of the best fit and never below `FIT_FLOOR` 5.
- Ambitious is the highest return; safe is the lowest risk of the rest; balanced is the highest (return - `BALANCED_RETURN_MIDPOINT` 50) / max(risk, `RISK_FLOOR` 10) of the rest. The floor stops a near-zero risk from dominating. Ties go to higher fit, then the lower SOC code.

### First idea matching ([first_idea.py](../packages/decision/avenir_decision/first_idea.py))
A typed first idea is matched in steps, stopping at the first step that finds anything: a SOC code, an exact name, a name that appears as whole words in the text (longest wins), the text starting a word in a name (at least `MIN_PREFIX_CHARS` 3 characters, shortest name wins), then fuzzy similarity of at least `_CUTOFF` 0.75. A tie gives no single match; the candidates are returned so the student can choose.
