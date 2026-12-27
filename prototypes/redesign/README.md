# Three redesigns of Avenir

Previews made on 2026-12-27 so one look can be chosen for the whole site. They are not the shipped app and nothing here is deployed.

Open any of these files in a browser. No server is needed.

| File | Layout |
|---|---|
| `chart.html` | One chart of every job stays on screen. Job, comparison, quiz and plan open beside it. |
| `versus.html` | Two jobs share a split page, one orange and one blue. |
| `sentence.html` | The page answers in large sentences with words you can change. |

Each has a home page, job list, page for all 412 jobs, comparison, quiz and saved plan. The figures are Avenir's own snapshot. The chatbot, guided conversation, BlackRock page and example profile are not included.

Quiz results use the app's interest scores only. The app also mixes in pay and growth.

## Change them

Edit `src/<name>.html`, `.css` or `.js`, then run `node prototypes/redesign/src/build.mjs`. `src/core.js` is shared. To refresh `src/data.json`, start the app and run `node prototypes/redesign/src/extract.mjs`.

Fonts are Figtree, Public Sans and Instrument Sans, under the SIL Open Font License in `src/fonts/`. The layouts were drawn with [taste-skill](https://github.com/Leonxlnx/taste-skill) 2.6.
