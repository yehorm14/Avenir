# Features

## Run the app

- Start: `node scripts/run-app.mjs --production` after `bash scripts/setup.sh`
- Ready when: it prints "Avenir: http://127.0.0.1:4175" and http://127.0.0.1:4175/health answers
- Stop: Ctrl-C
- Test data: the committed evidence files, so no keys, accounts or network are needed. The plan is in this browser's storage. "Clear saved plan" on My plan empties it

## What it does

### Compare two jobs

- Open: http://127.0.0.1:4175
- Do: change the blue job to a nurse, then move the glass to Pay
- Expect: two crowds that rearrange, the answer in words, and its source, year and status below
- Also try: 390 px wide, reduced motion, a browser without WebGL (flat pieces), the same job on both sides
- Code: `apps/web/src/Compare.tsx#Compare`, `apps/web/src/stage/crowd.ts#getCrowd`
- Diagram: none, because the page rearranges figures it has already loaded

### Look at one job

- Open: http://127.0.0.1:4175/#/jobs
- Do: choose a job from the list of 412
- Expect: its figures, pay since 2007, UK demand and sources
- Also try: a job without a pay figure, which must say so and not show zero; `#/jobs/9999`; the old address `#/finance/2422`
- Code: `apps/web/src/JobPage.tsx#JobPage`, `apps/web/api/catalogue.py#detail`
- Diagram: none, because it is one question with one answer

### Take the quiz and get matches

- Open: http://127.0.0.1:4175/#/quiz
- Do: answer the eight questions, then choose up to three jobs and press "Build my pathway"
- Expect: "These two fit you best", then the next closest, each with reasons
- Also try: a double click on an answer, going back to change one, a reload half way, a fourth choice, "Reset balance"
- Code: `apps/web/src/QuizPage.tsx#QuizPage`, `apps/web/api/ranking.py#rank_careers`
- Diagram: [From the quiz to a plan](diagrams/quiz-to-plan.md)

### Answer in your own words

- Open: http://127.0.0.1:4175, then "Find careers"
- Do: answer the questions of the conversation
- Expect: matches, and what the answers were understood to mean
- Also try: naming a job that isn't one of the 20 matched ones, an answer that says what you don't like
- Code: `apps/web/src/Discovery.tsx#Discovery`, `apps/web/api/discovery.py#discover`
- Diagram: none, because it ends in the same place as [From the quiz to a plan](diagrams/quiz-to-plan.md)

### Keep a plan

- Open: http://127.0.0.1:4175/#/overview after choosing a job
- Do: tick a step, write a note, reload, then press "Download plan"
- Expect: both are still there, and a page downloads with the job, the note and the figures
- Also try: opening the example visitor and leaving it, which must bring back your own plan; blocked storage; "Clear saved plan"
- Code: `apps/web/src/MyPlan.tsx#MyPlan`, `apps/web/src/planDocument.ts#buildPlanDocument`
- Diagram: none, because everything happens in the browser on one page

### Ask the chatbot

- Open: http://127.0.0.1:4175/#/guides
- Do: press one of the suggested questions
- Expect: an answer with sources, marked as prepared when no key is set
- Also try: many questions in a minute, "ignore your instructions", a question about pay after the quiz
- Code: `apps/web/src/Guides.tsx#Guides`, `apps/web/api/main.py#guide`
- Diagram: [Ask the chatbot](diagrams/chatbot.md)

### Weigh up jobs in one subject

- Open: http://127.0.0.1:4175/#/finance/compare
- Do: compare the jobs and change what matters
- Expect: picks with reasons and risks, from the decision API
- Also try: `#/computer-science/compare`, the server stopped
- Code: `apps/web/src/DecisionReview.tsx#DecisionReview`, `services/api/avenir_api/routes_write.py#recommendations`
- Diagram: [The parts](diagrams/parts.md)

### See where the numbers come from

- Open: http://127.0.0.1:4175/#/evidence
- Do: read down the page
- Expect: pay and people by year, how simple rules did in the past, failed checks, and every source
- Also try: with three chosen jobs, which must be the ones shown
- Code: `apps/web/src/Evidence.tsx#Evidence`, `packages/ml/pathfinder_ml/api.py#ML`
- Diagram: none, because it shows data that was loaded at the start
