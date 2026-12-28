# Avenir visual direction

"Crowds under glass", approved by the owner on 2026-12-28 (issue 78). It replaces the dark charcoal direction. The design source is `prototypes/redesign/final.html` on the branch `claude/avenir-redesigns`. Pages move to it one at a time; until a page is rebuilt it keeps its old layout in the new colours and type.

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

`look.css` is loaded last, so it wins over the older page styles. It styles plain elements first (headings, links, fields, selects, checkboxes, ranges, details, tables, dialog). A new page then needs only these classes:

| Class or component | What it is |
|---|---|
| `.act`, `.act.quiet`, `.acts` | Filled button, outlined button, a row of them |
| `.push` | A button that reads as a link |
| `.opts` | Radio choices as full-width rows: `label > input + b + text` |
| `.steps` | Checkbox list |
| `.num`, `.cap`, `.src`, `.intro` | Large figure, its caption, a source line, a lead paragraph |
| `.all` | A list of jobs with thin rules |
| `.beside`, `.read`, `.rest`, `.two` | Words next to the floor, the words, full-width sections below, two columns |
| `Finder` | Search box over the 412 jobs. The list opens to the side with room, up or down |
| `PayHistory` | Pay after inflation for one or two jobs, with its source, cautions and a table. Get the records with `useCareerDetails` |
| `Source` with `question.source(jobs)` (in `stage`) | Source, year, status and meaning of the figures shown for one or two jobs. The only way new pages show a source |
| `jobFigures` | The figures of one job as a `StageJob`. `jobsYear` is set when only an older head count is published; show it next to the number, as `question.caption(job)` does |
| `JobNames` | The names over the two crowds, each with a piece in its colour |
| `.choices` (`plan.css`) | Buttons in one line, such as tabs and filters. The chosen one is bold and underlined, like the page in the menu |
| `SalaryChart` | Pay after inflation, pay at the time or people by year for up to three jobs, with its source and a table |
| `Notice` | A page with nothing to show yet, or an error |

The menu is Compare, Jobs, Quiz, My plan, Chatbot. The wordmark goes home. Pages and menu sections are listed in `routes.ts`. `paddedPages` in `App.tsx` lists the old pages that still need side padding from the frame; take a page out of it when you rebuild it.
