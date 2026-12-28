# Avenir application

The complete React/Vite + FastAPI product lives here. See the [root README](../../README.md) for setup and [docs/architecture.md](../../docs/architecture.md) for how the parts fit.

From the repository root after installing dependencies:

```sh
npm --prefix apps/web run build
node scripts/run-app.mjs --production
```

Open http://127.0.0.1:4175. One service serves the UI, the experience API and the team's canonical `/api/v1` API using the shared envelope. `/docs`, `/openapi.json` and `/health` are on the same origin. No credentials are required. Use the launcher without `--production` for Vite development; both modes expose the same API format.

The menu is Compare, Jobs, Quiz, My plan and Chatbot. The wordmark opens Compare, the home page.

- **Compare** (`#/discover`) sets any two of the 412 jobs against each other. Below it are the other ways to start: the quiz, the guided conversation, Amira's example and the BlackRock page.
- **Jobs** (`#/jobs`, `#/jobs/2134`) lists every job and holds everything Avenir knows about one. Going back returns to the same row, search and order. 20 jobs have interest affinities, a study guide and a pathway; the others say what is missing.
- **Quiz** (`#/quiz`) asks eight questions. Pressing an answer saves it and opens the next question, and the last one opens the result, or the first question without an answer. The glass goes back. `#/conversation` asks in your own words instead. Both end at `#/matches`, where the visitor weighs interest, pay and growth and picks up to three jobs.
- **My plan** (`#/overview`) has the first steps, notes, courses, figures, saved opportunities, the chatbot and the download. `#/path`, `#/opportunities` and `#/evidence` belong to it. Answers, choices, ticks, notes and links stay in this browser.
- **Chatbot** (`#/guides`, `#/guides/2134` for one job) gives prepared answers with sources, and says so when it cannot connect.
- `#/blackrock` shows careers at BlackRock from its own reports and public websites.

`#/computer-science` and `#/finance` list the jobs of one subject with their figures, order them by how much pay and past growth matter to the visitor, and set the first against other careers (`/api/v1/recommendations`). “Plan this career” saves the job without claiming the user completed discovery. `#/finance/compare` opens at the comparison, and an old address such as `#/finance/2422` opens that job. Everything Avenir knows about one job is on `#/jobs/<soc>`.

`api/main.py` contains the internal experience endpoints; `api/application.py` assembles the served production application and wraps them in the canonical envelope. Low-level API tests preserve the original payload checks; assembled application tests exercise the real served envelope, both API layers, validation, no-key decisions and static UI. `api/product_data.py` excludes unreviewed sample catalogue inputs from ranking and lowers confidence for that absence. It preserves genuine ML observations.

The UI follows [docs/design.md](../../docs/design.md): two crowds under a piece of glass, a pale floor, large plain headings and one self-hosted font, Schibsted Grotesk. Nothing is loaded from other sites.

```sh
npm --prefix apps/web test
npm --prefix apps/web run format:check
npm --prefix apps/web run build
npm --prefix apps/web run test:browser
.venv/bin/python -m pytest apps/web/api/tests
```

Numbers retain provenance and missing-data caveats. Ranking is deterministic; guide replies are prepared and cited, with cancellation and retry. No hosted LLM, live vacancy feed, starting-pay prediction or validated psychological assessment is claimed. The root README documents responsible AI, data coverage, attribution and the boundaries of the demo.
