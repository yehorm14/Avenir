# Redesigns of Avenir

Previews made on 2026-12-27 and 2026-12-28 so one look can be chosen for the whole site. They are not the shipped app and nothing here is deployed.

Open any of these files in a browser. No server is needed.

| File | Layout |
|---|---|
| `chart.html` | One chart of every job stays on screen. Job, comparison, quiz and plan open beside it. |
| `versus.html` | Two jobs share a split page, one orange and one blue. |
| `sentence.html` | The page answers in large sentences with words you can change. |

Head to head (`versus.html`) was liked best, so three more were built on it:

| File | What is different |
|---|---|
| `glass.html` | A piece of clear glass slides across the figures and opens the one it rests on. |
| `type.html` | The two job names are the chart. The one ahead gets wider, heavier letters. |
| `solid.html` | Two crowds of 3D pieces, one per 1,000 workers, rearrange for each figure. |

The final mock-up joins `solid.html` and `glass.html`, as asked on 2026-12-28:

| File | What it does |
|---|---|
| `final.html` | A block of clear glass slides over four small crowds. The big crowds rearrange to match. |

On `solid.html` and `final.html`, `?settled` skips the movement and `?flat` shows the version without WebGL.

Each has a home page, job list, page for all 412 jobs, comparison, quiz and saved plan. The figures are Avenir's own snapshot. The chatbot, guided conversation, BlackRock page and example profile are not included.

Quiz results use the app's interest scores only. The app also mixes in pay and growth.

## Change them

Edit `src/<name>.html`, `.css` or `.js`, then run `node prototypes/redesign/src/build.mjs`. `src/core.js` is shared. To refresh `src/data.json`, start the app and run `node prototypes/redesign/src/extract.mjs`.

Fonts are Figtree, Public Sans, Instrument Sans, Onest, Anybody and Schibsted Grotesk, under the SIL Open Font License in `src/fonts/`. The layouts were drawn with [taste-skill](https://github.com/Leonxlnx/taste-skill) 2.6.
