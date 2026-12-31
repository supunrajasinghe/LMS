# 0002: Design refresh (website and student app)

Owner chose the peacock blue set on 2026-12-31. Looks only: features, URLs and
saved data stay the same. Each step ends with tests, a check on phone and
laptop widths in English, Sinhala, light and dark, and before/after pictures.

| Step | What | State |
|---|---|---|
| 1 | Colours and basics: tokens, buttons, inputs, cards, labels, titles, logo and app icon | Done |
| 2 | Student website matches the app: "Next up" first, tabs in Exams, clearer month cards. Home data comes from one function for both (`src/lib/student-home.ts`) | Done |
| 3 | Student app: Home, Classes, Exams, Payments, Profile, loading and empty screens. A screen shows its outline while it loads, and an empty one says what comes there | Done |
| 4 | Exam screens in both: the clock in a blue bar with progress, amber in the last 5 minutes and red in the last one; bigger answer buttons; results with counts and a "To revise" filter. On a phone the paper's buttons cover the website's bottom menu. `clock`, `timeLevel`, `lineResult` and `countResults` are shared by both | Done |
| 5 | Public pages: blue home page top with the teacher's photo from Settings (first letter of the name until there is one), then schedule, free papers and how to join; free papers are one tap each; login pages match the app. Still needs the real photo, and a logo if there is one | Done |
| 6 | Teacher area: slips and answers that wait come first on the home page, with counts in the menu; a bottom bar on phones. A slip opens over the page with Approve under it. Waiting answers are listed by paper, "Save & next" stays with the same paper before going to the next one, and on a phone the marks stay in reach while reading. Edit and delete sit behind one button in the lists | Done |

## Colour rules

- `primary` (peacock) is for actions, links and the current choice.
- `hero` is the strong brand block with white text, one per screen, the same in
  both themes. `cta` (marigold) is the button on it: the one next step.
- Green is active or right, amber (`highlight`) is waiting or partly right, red is wrong or
  refused. Don't use them for decoration.
- Text on its background keeps a contrast of at least 4.5 to 1.
- The values live in `src/app/globals.css`, and in the app in `src/global.css`
  and `src/theme/colors.ts`. Change them together, with `src/lib/theme.ts`,
  `src/app/icon.svg` and the app's `app.json` and icon images.
