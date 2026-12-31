# Tests

## Unit tests

```bash
npm test
```

Vitest, `tests/**/*.test.ts`: pure logic (months, money, CSV, SMS text,
OTP, dictionaries). No database or server needed.

## End-to-end tests

```bash
npm run e2e
```

Playwright drives a phone-sized Chromium (Pixel 7) through the flows that
matter (plan 0001, D-36):

| Spec | Flow |
|------|------|
| `auth.setup.ts` | Teacher and student register with the SMS code; the teacher is made ADMIN and creates a batch |
| `01-auth.spec.ts` | Wrong password, the Sinhala switch on sign-in, forgot password with a code |
| `02-payments.spec.ts` | Student sends a bank slip, teacher approves, month unlocks; CSV export |
| `03-exams.spec.ts` | Timed MCQ with instant marks; essay photo upload marked by the teacher |
| `04-announcements.spec.ts` | Teacher posts to the batch; the student sees it in English and Sinhala |
| `05-theme.spec.ts` | Dark follows the device; the sun/moon choice beats it and survives reloads |
| `06-answer-sheet.spec.ts` | Teacher lays out an answer sheet; the student fills it in; key, written marks, results after closing, corrected key, early/late start |
| `07-mixed-mcq.spec.ts` | MCQ paper with one, several and written answers; marks so far, then final; papers and attempts in the old format; closing time |
| `08-written-sheet.spec.ts` | Write-only answer sheet: sections, writing spaces, a long answer, section names in marking and results |
| `09-api.spec.ts` | Student app API: sign-up, sign-in, sign-out, reset, teachers and cookies refused, the wrong-password limit on both the API and the form |
| `10-api-student.spec.ts` | Student app API: home, classes, locked files, exams, essays and slips |
| `11-push.spec.ts` | App notifications: who gets them, the five-minute job, once only, forgotten phones |
| `12-student-app.spec.ts` | The app's install page and the versions it reports |
| `13-paper-access.spec.ts` | Who can open a paper: several batches, chosen students, all |
| `14-material-access.spec.ts` | The same for tutes and lessons; editing one that is already uploaded |
| `15-public-sinhala.spec.ts` | Public pages in Sinhala, the choice carried to sign-in, no sideways scrolling on a small phone |
| `16-sinhala-settings.spec.ts` | Sinhala boxes in Settings, and the English fallback on the home page |
| `17-student-language.spec.ts` | Tab titles, `<html lang>`, the language on the account, a new device, the app's route |
| `18-teacher-sinhala.spec.ts` | Every teacher page without English sentences, the switch, form messages, ready-made reasons in each reader's language |
| `19-student-pages.spec.ts` | Home puts the paper to go on with first, exam tabs with their own address, this month first in Classes |

### What it runs against

The tests never touch dev data. `playwright.config.ts` starts a second dev
server on port 4510 with:

- database `lms_e2e` on the dev replica set (`npm run db:dev` must be running);
  `e2e/reset.mjs` drops it before the server starts, and refuses any other
  database name;
- build folder `.next-e2e`, so it can run next to `npm run dev` on 4500;
- file storage in `.data/e2e-storage` (the local storage driver);
- `SMS_PROVIDER=console` with `SMS_TEST_OUTBOX=1`: every SMS also goes to
  the `sms_outbox` collection, where the tests read the codes. The console
  provider refuses to start in production, so this cannot leak there;
- PayHere switched off (`PAYHERE_MERCHANT_ID` empty).

Exams are seeded straight into the database (the builder UI is not part of
these flows). Everything else goes through the pages.

Set `E2E_MONGODB_URI` to use another database; its name must still be
`lms_e2e`.

### When a test fails

`npx playwright show-report` opens the HTML report. Failed tests keep a
trace: `npx playwright show-trace test-results/<test>/trace.zip`.

The Playwright version is pinned (1.64) to match the Chromium build already
on the development Mac. After upgrading it, run `npx playwright install chromium`.
