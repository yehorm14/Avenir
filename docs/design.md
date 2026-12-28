# Avenir visual direction

"Crowds under glass", approved by the owner on 2026-12-28 (issue 78). Every page follows it.

## The idea

Two jobs are two crowds of solid pieces, orange and blue, on one pale floor. A piece of clear glass picks the question (people, pay, growth, AI) and the crowds rearrange to answer it. Everything around them stays quiet: large plain headings, thin rules, short sentences.

## Rules

- No cards inside cards, no icons as decoration, no small capitals, no pills.
- Orange is the first job and blue is the second, everywhere. They never colour text or mean good and bad.
- Every figure has its source, year and status next to it. A missing value says it is not published.
- Controls are at least 44 px tall. Nothing scrolls sideways from 320 px up.
- Focus is a 3 px ink outline. Movement stops with reduced motion.

## Colours, type and spacing

Defined once, at the top of `apps/web/src/look.css`.

| Name | Value | Use |
|---|---|---|
| `--a` | `#f4622a` | First job |
| `--b` | `#5a9fe6` | Second job |
| `--ink` | `#17181b` | Text, filled buttons, lines that matter |
| `--floor` | `#ececea` | The page |
| `--soft` | `#4a4b50` | Sources and notes |
| `--rule` | `#cfcfcb` | Thin rules |
| `--good`, `--warn`, `--bad` | dark green, brown, red | Status words only |
| `--edge` | 16 to 64 px | Space at the sides of every page |
| `--head` | 64, 56 or 88 px | Height of the header; 88 px below 375 px wide, where the menu has its own line |

The font is Schibsted Grotesk (OFL), served by the app itself from `@fontsource-variable/schibsted-grotesk`. Body text is 18 px (17 px on phones), sources 15 px (14 px on phones). Headings are bold with tight spacing.

## Shared parts

`look.css` styles plain elements first (headings, links, fields, selects, checkboxes, ranges, details, tables, dialog), then the classes below. A page adds a small stylesheet of its own only for what no other page has. `look.css` is loaded after the page styles, so between two rules of the same weight it wins.

| Class or component | What it is |
|---|---|
| `.act`, `.act.quiet`, `.acts` | Filled button, outlined button, a row of them |
| `.push` | A button that reads as a link |
| `.opts` | Answers as full-width rows: `button[aria-pressed] > b + text`. A press saves the answer and goes on |
| `.steps` | Checkbox list |
| `.num`, `.cap`, `.src`, `.intro` | Large figure, its caption, a source line, a lead paragraph |
| `.all` | A list of jobs with thin rules |
| `.beside`, `.read`, `.rest`, `.two` | Words next to the floor, the words, full-width sections below, two columns |
| `Finder` | Search box over the 412 jobs. The list opens to the side with room, up or down |
| `PayHistory` | The one chart by year, for one to three jobs, with its source, cautions and a table. `withMeasures` adds pay at the time and people, `side` picks the colour of a single job. Get the records with `useCareerDetails` |
| `Source` with `question.source(jobs)` (in `stage`) | Source, year, status and meaning of the figures shown for one or two jobs. The only way new pages show a source |
| `jobFigures` | The figures of one job as a `StageJob`. `jobsYear` is set when only an older head count is published; show it next to the number, as `question.caption(job)` does |
| `JobNames` | The names over the two crowds, each with a piece in its colour |
| `.choices` | Buttons in one line, such as tabs and filters. The chosen one is bold and underlined, like the page in the menu |
| `LatePage` | Wraps a page whose code loads when it is opened. Says so while it waits, and offers Try again if it fails |
| `Notice` | A page with nothing to show yet, or an error |

The menu is Compare, Jobs, Quiz, My plan, Chatbot. The wordmark goes home. Pages and menu sections are listed in `routes.ts`.
