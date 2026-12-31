# 0001 — LMS master plan

Status: Phases 1–8 built 2026-12-08, Phase 9 (answer sheets) 2026-12-31 (PayHere verified locally with a simulated notify; sandbox and live payment still to do. FitSMS needs the owner's token and sender ID)
Spec: [`CLAUDE.md`](../../CLAUDE.md) (the product specification; this plan does not repeat it)

## Goal

One Next.js app for a Sri Lankan tuition class: a public free-materials hub,
a student area (`/dashboard`) gated by monthly class cards, and a teacher
area (`/admin`). Built in four phases; each phase is verified before the next.

## Decisions

| ID | Decision | Why |
|----|----------|-----|
| D-1 | Next.js 16 (App Router, `src/`, `proxy.ts` instead of `middleware.ts`) | Spec asks for 15+; 16 is current and renames middleware to proxy. |
| D-2 | MongoDB + Mongoose for app models; Better Auth uses the native driver through `mongodbAdapter` on the same connection | One connection pool; auth collections stay Better Auth's own. |
| D-3 | Auth collections are prefixed `auth_*` (`auth_user`, `auth_session`, `auth_account`, `auth_verification`) | Keeps them apart from app collections, same as Gannago/SalonPass. |
| D-4 | Sign-in with **email or mobile + password**. Mobile (Sri Lankan, stored E.164 `+947XXXXXXXX` in `auth_user.phoneNumber`, unique) is required at sign-up, email optional; with no email we store a placeholder `<digits>@phone.lms.invalid` because Better Auth needs one. A mobile login is resolved to the account's email in the sign-in action. `phoneNumber` is **our own field**, not Better Auth's `phoneNumber` plugin: that plugin refuses any number that was not OTP-verified, Users cannot change it through `/update-user`. Phase 6 kept our own field and added our own SMS code flow (D-24 – D-27) rather than switching to the plugin. | Many students have no email but all have a phone. |
| D-5 | `role` (`STUDENT`/`ADMIN`) and `studentCode` are server-set fields (`input: false`). The first admin is promoted with `npm run auth:set-role`. | A sign-up form must never be able to choose its role. |
| D-6 | `studentCode` = `STU-<examYear>-<seq>` (3+ digits, per exam year), from an atomic `$inc` on a `counters` collection inside the user-create hook. Admins get none. | Matches the spec example `STU-2026-001`; no race on concurrent sign-ups. |
| D-7 | `cacheComponents` off; pages that touch the DB are dynamic. | Almost every page reads the session; Docker builds on Dokploy cannot reach the DB. |
| D-8 | Access checks happen three times: `proxy.ts` (cookie present → fast redirect), the area layout (`requireRole`), and every server action / route handler (`requireRole` again). | The proxy is only a UI gate; the spec forbids relying on it alone. |
| D-9 | Fonts: Inter + Noto Sans Sinhala via `next/font`, Sinhala listed second in the stack so Latin glyphs come from Inter. UI copy is English for now; Sinhala UI is a later decision. | Spec typography; i18n not asked for yet. |
| D-10 | Local dev DB: `npm run db:dev` (single-node replica set on port **27128**, data in `.data/`), app on port **4500**. | Free ports next to SalonPass (4100/27118) and RouteMate (4200/4300); a replica set allows transactions (payment approval in Phase 2). |
| D-11 | Money is stored in **LKR rupees as integers** (`monthlyFee: 2500`). | No cents in tuition fees; PayHere takes `amount` as a 2-dp string, formatted at the edge. |
| D-12 | Month keys are `YYYY-MM` strings in Asia/Colombo time. | Spec format; "this month" must not flip at UTC midnight. |
| D-13 | Storage sits behind one driver interface: R2 when all `R2_*` are set, else a **local driver** (`.data/storage`, HMAC-signed 5-minute URLs via `/api/storage/*`). Production refuses the local driver unless `STORAGE_DRIVER=local`. Browser uploads go **straight to storage** with a presigned PUT; the saving action re-checks the key (owner prefix, exists, size, type). See `docs/storage.md`. | Whole flow testable without cloud credentials; no large files through the app server. |
| D-14 | A card stays **ACTIVE after its month ends**: a paid month's content stays open. `EXPIRED` is reserved for a revoked card. A rejected slip deletes its PENDING card so the student can send another. | Students revise old months before the exam; they paid for that content. |
| D-15 | Every payment path (slip approval, cash, later PayHere) ends in `grantCard()` inside one MongoDB transaction with the payment update (`src/lib/cards/service.ts`). Marking cash supersedes a waiting slip for the same month (the slip is rejected with "Paid in cash"). | A card is never ACTIVE without a COMPLETED payment; no double payments. |
| D-16 | Students can pay for last month, this month and the next two; the teacher can mark cash for two months back to two ahead. Fee = the batch's `monthlyFee` at the time of payment. | Covers late and early payers without an open-ended month picker. |
| D-17 | One submission per student per exam (unique `{examId, studentId}`). Once any student has started an exam its questions and answers are locked; title, instructions and publishing stay editable. An exam with submissions cannot be deleted. Essay answers can be re-sent until the teacher marks them. | Marks stay comparable across students and a later edit can never re-grade work already done. |
| D-18 | The server holds the MCQ clock (`deadlineAt`) with a 30 s grace for slow networks. Each tap saves one answer atomically; an attempt past its deadline is graded with what was saved, on the next read. Correct answers and explanations never reach the player — only the review after grading. | Closing the tab or changing the device clock cannot buy extra time, and nothing in the page source gives the answers away. |
| D-19 | PayHere is off until `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET` are set (`PAYHERE_MODE` picks sandbox/live). Checkout records a PENDING `PAYHERE` payment only; the card is untouched until the notify. Online attempts that never complete are hidden from history. | The app ships before a live merchant exists; abandoned checkouts must not block slips or clutter the lists. |
| D-20 | Only the server-to-server notify completes a PayHere payment: md5sig + our merchant id + the order's exact amount and LKR. `2` → COMPLETED + `grantCard()` in one transaction (a waiting slip for that month is closed); `-1/-2` → REJECTED; `-3` → REJECTED and the card it paid for EXPIRED. A second payment for an ACTIVE month is kept and flagged for refund. | The return URL is browser-controlled; a forged or replayed notify must not unlock anything. |
| D-21 | Production image: Dockerfile with node:22-slim standalone, port 4500, `/api/health` (pings MongoDB), no DB or secrets at build time. `eslint` stays on 9 and `@types/node` on 22 so `npm ci` in the image accepts the peer ranges. | Dokploy builds from the Dockerfile; `npm ci` in the image is stricter than local npm. |
| D-22 | Teachers can revoke a card (ACTIVE → EXPIRED, reason kept) and restore it only while its payment is COMPLETED and not refunded. "Mark refunded" keeps the payment COMPLETED for the record, sets `refundedAt/By/Note`, removes it from revenue and revokes the card it paid for. Money is returned outside the app (cash or PayHere dashboard). | Status values stay as the spec defines them; the record shows what happened and the books stay right. |
| D-23 | Unused uploads are cleared by hand from *Overview → Storage* (`/admin/storage`): it lists objects under the upload prefixes older than 24 h that no record references, and deletes them (re-checked at delete time, at most 1000 per run). No cron. | Uploads land before their form is saved; 24 h keeps open forms safe; the runtime image has no scripts and Dokploy runs no crons. |
| D-24 | SMS goes through `src/lib/sms`: `SMS_PROVIDER=console` (dev; refused in production) or `fitsms` (FitSMS.lk v4, Bearer `FITSMS_API_TOKEN`, approved `SMS_SENDER_ID` — the gateway already chosen for GannaGo). Caps: 5 codes per number per hour (notices are exempt, Phase 8), `SMS_DAILY_CAP` (default 300) of all SMS per day. `sms_log` keeps masked number, purpose, provider id, segments and errors — never the message text (it holds the code); 90-day TTL. | One cheap local gateway; caps stop SMS pumping; logs can't leak codes. |
| D-25 | Our own codes (`otp_codes`): 6 digits, stored as an HMAC with `BETTER_AUTH_SECRET`, valid 10 min, 5 wrong tries then dead, a new code at most every 60 s; purposes `signup` and `reset`. Not Better Auth's phoneNumber plugin (D-4). | Small, testable, and fits our own `phoneNumber` field. |
| D-26 | Sign-up needs the code sent to the mobile. The `user.create` hook consumes a verified `signup` code for that number (within 15 min), so a direct `/api/auth/sign-up/email` call cannot skip it. New users get `phoneVerifiedAt`; existing accounts are not forced to verify. | Stops anyone registering (and so blocking) someone else's number. |
| D-27 | Forgot password by SMS at `/forgot-password`: mobile or email → code to the account's mobile → new password; every session of that user is signed out. The page answers the same whether or not the account exists: same reply, same timing (the SMS is sent after the response, its errors only logged) and one wrong-code message. | Most students have no real email (placeholder addresses), so SMS is their only way back in. |
| D-28 | Institute details (name, tagline, teacher, photo, subject, contacts, bank account, class schedule) live in one `settings` document (`_id: "site"`) edited at `/admin/settings`. `src/lib/site.ts` keeps the defaults, used until the owner saves. Pages read it through `getSite()`, cached per request. The teacher photo goes to the public bucket under `site/`. | The owner can put in the real copy (Q-1) without a code change or a deploy. |
| D-29 | A payment can cover 1–6 consecutive months of one batch: **one `Payment` per month**, sharing a `groupId`, each for the batch's monthly fee (no term discount). A slip group shares one slip photo and is approved or rejected as a whole. A PayHere group has one order: the first payment holds `payhereOrderId`, and the notify completes the whole group against the group total. Refunds, revokes and revenue stay per month. Every month must be free (not active, no slip waiting) or nothing is created. | Cards, the access gate, refunds and the revenue chart all keep working on one month at a time. Nothing that reads payments has to learn about ranges. |
| D-30 | SMS notices to students, each type with its own switch in `/admin/settings` (all off by default): slip approved, slip rejected (with the reason), cash payment recorded, essay marked. One SMS per event (a slip group sends one). They are sent after the response with `after()`, so a failed SMS never blocks the teacher, and they go through the same caps and `sms_log` (purpose `notice`). English only: one GSM-7 segment instead of three or more in Unicode. | Students mostly don't open the app to check. Each SMS costs money, so the owner chooses which ones to send. |
| D-31 | An essay answer is either up to `MAX_ANSWER_PHOTOS` photos **or** one PDF (≤ 20 MB, intent `answer-pdf`) such as a phone scan. It is stored in the same `essayImageR2Keys` list. A `.pdf` key is shown as a PDF (in the marking screen through the same file route), not an image. Corrected uploads stay images. | Some students scan with CamScanner/Google Drive and get one PDF. The submission shape and the access gate stay the same. |
| D-32 | Announcements: the teacher posts a title + text to **one batch or everyone**. A batch's audience is the students with an ACTIVE or PENDING card for that batch this month or last month. They show on the student dashboard until they expire (default 14 days, at most 60), newest first. "Also send as SMS" texts each recipient once, after the response. Before sending, the form shows how many students will get it; an SMS broadcast that would go over what is left of the daily cap is refused whole (no partial send). | Class changes reach students who are actually attending, without a WhatsApp group. A half-sent broadcast is worse than none. |
| D-33 | Payment export: `/api/admin/payments/export?month=YYYY-MM` downloads a CSV of payments **received** that month (by `verifiedAt`, the same basis as the revenue chart): date, student code, name, mobile, batch, month paid for, method, amount, status (paid / refunded), reference, note. UTF-8 with a BOM so Excel shows Sinhala names. Cells starting with `= + - @` are prefixed with `'`. Admin only. | For the teacher's accounts or a tax return, in a file they can open in Excel. |
| D-34 | Backups: use **Dokploy's scheduled database backups** to an S3 destination (an R2 bucket of its own), daily, keeping 14. `scripts/backup.sh` does the same by hand (`mongodump --archive --gzip` through the `mongo` image) for a one-off copy before a risky change. `docs/backups.md` has both and a tested restore. Uploaded files are in R2 and are not part of the database backup. | The database holds payments and marks; losing it loses money records. Dokploy already does this for its databases, so no new service. |
| D-35 | Sinhala interface: a සිංහල / English switch for **students** (dashboard, sign-in, register, forgot password) stored in the `lms_lang` cookie (no URL prefix, English by default). Strings live in `src/lib/i18n/{en,si}.ts` with typed keys: server pages call `getT()`, client components `useT()`. The teacher area and owner-written content (batch titles, materials, settings) stay as written. Messages built in student-facing server actions are translated; deeper service errors stay English for now. The Sinhala text needs a native speaker's read before launch. | Most students read Sinhala first. A cookie keeps links and SEO simple: the public pages stay English. |
| D-36 | End-to-end tests with Playwright (`npm run e2e`) against a second dev server on port 4510 (`NEXT_DIST_DIR=.next-e2e`, database `lms_e2e` on the dev replica set, storage under `.data/e2e-storage`), so they never touch dev data. The console SMS provider also records messages in an `sms_outbox` collection when `SMS_TEST_OUTBOX=1`, which the tests read for codes. That provider still refuses to run in production. | Click-through checks for the flows that matter (register, pay, approve, MCQ, essay, announcements), repeatable after any change. |
| D-37 | Dark mode on every page. With no choice stored it follows the device (`prefers-color-scheme`); the sun/moon button in each header stores `lms_theme` = `light` or `dark` in localStorage. An inline script in `<head>` (`src/lib/theme.ts`) sets the `.dark` class on `<html>` before the first paint. There is no cookie and no next-themes dependency, so the root layout stays static-friendly. Colours come from the `.dark` variables in `globals.css`, plus `dark:` variants on the few hard-coded tones. | Many students study at night on phones, and the app looks right whichever theme the phone uses. |
| D-38 | Third paper type **Answer sheet** (`SHEET`): the questions are handed out outside the app and students fill in only the answers. The teacher sets the number of questions (1–100) and, per question, the kind (**one answer**, **several answers**, **written**), 2–6 options (numbered 1, 2, 3… like printed A/L papers) and the marks. It lives in `Exam.sheet` and `Submission.sheetAnswers`, separate from MCQ `questions`. | Hall and Zoom papers get automatic marking without typing the questions in. MCQ and essay papers stay untouched. |
| D-39 | An answer sheet has `opensAt` / `closesAt` (Colombo time). A student can start only in that window, and their clock is the shorter of the time limit and the closing time. Scores, the key and the review stay hidden until the paper closes (plus the 30 s grace). An attempt left open is handed in by the next student or teacher page that reads it. | Early finishers can't pass on the answers. No cron is needed. |
| D-40 | "Several answers" scores full marks only for exactly the right set, no part marks. Written answers are marked by the teacher in Marking; a blank one is 0. A sheet is GRADED once the key is complete and every written answer has marks. `Submission.needsMarking` says whether the teacher has something to do, so a sheet that only waits for its key is not in the queue. | Simple rule students know from paper exams; the queue shows only real work. |
| D-41 | The answer key can be entered or corrected at any time, also after students sat the paper: every sheet handed in is re-marked on save. The layout (number of questions, kinds, options, marks) is locked after the first attempt. This is the one exception to D-17. | The key is often ready only after the exam, and a wrong key must be fixable. |
| D-42 | MCQ papers can mix **one answer**, **several answers** and **written** questions, each with its own marks and 2–6 options (the spec's 4–5 was too tight). Marking, saving and handing in are the same code as answer sheets (`src/lib/exams/attempts.ts`), with the rules of D-40. Choice questions still show at once with "marks so far" while written ones wait for the teacher. Opening and closing times are optional; with them D-39 applies. Old papers (no `kind`) read as one answer, 1 mark; old attempts keep `mcqAnswers`, new answers go to `sheetAnswers`. The layout and key stay locked after the first attempt (D-17). | The teacher asked for the same question kinds when the questions are shown in the app. One engine means one set of rules to keep right. |
| D-43 | An answer sheet can have named **sections** (`sheetSections`: title + first question; question numbers run on through the paper) and a **writing space** per written question (short, medium, long; the box still grows). The builder can make every question written in one tap. A written answer can be 10,000 characters (was 2,000). Section names and spaces are only looks, so they stay editable after students start. The questions are sent outside the app (mail); the app never holds or shows them. | The teacher mails the questions and wants students to see only the sections and the spaces to write in. |
| D-44 | The student phone app (`~/Documents/my/LMS-mobile`, its own plan) talks to `/api/v1`: thin routes over the same services as the website. It signs in with a **signed bearer token** (Better Auth `bearer`, 30 days) and the API ignores cookies. Sign-in, sign-up and reset rules moved to `src/lib/auth/core.ts`, used by the forms and the API. Wrong passwords are now limited (`login_attempts`): 10 per account and 60 per network in 15 minutes; a new password clears the account's count. Better Auth's own `/sign-in/email` endpoint is off, because it would skip that count. Framework-free files are copied to the app with `npm run app:sync`. | One set of rules for both. Better Auth's rate limit never saw our form sign-ins, so passwords could be guessed without a limit. |
| D-45 | The app's class, file, exam, essay and slip routes reuse the website's rules: `src/lib/exams/student-view.ts` alone decides what a student may see of a paper, `src/lib/files/access.ts` who may open a file, `src/lib/cards/slip.ts` how a slip is accepted. Website pages use the same functions. An answer after the deadline gets its own error, `TIME_UP`, so the app stops retrying it. | A rule changed in one place holds for both. Right answers and closed marks can't leak through the second door. |
| D-46 | Notifications to the student app go through Expo's push service (`src/lib/push`). A phone (`devices`) belongs to one sign-in, so logging out, a new password or an expired session stops them. New announcements, approved and rejected slips, cash payments and marked papers are sent at once; "a paper is open" and "results are out" come from `POST /api/jobs/notices`, called every 5 minutes with `JOBS_SECRET`. The exam remembers the time it announced, so overlapping runs send once and a moved paper is announced again. Openings older than 6 hours and results older than 24 hours are skipped. Marks are never in the text. | Free, unlike SMS. A lock screen is not private. |
| D-47 | Students install the Android app from `/app` on the website. `STUDENT_APP_APK_URL`, `STUDENT_APP_VERSION` and `STUDENT_APP_MIN_VERSION` say what is offered; without the first the page says the app is coming and nothing links to it. | The app has slip upload, which the stores restrict; the owner publishes a new version without a code change. |
| D-48 | "Who can open this paper?" has three answers: **batches** (`PAID`: one or more in `batchIds`, one month; an ACTIVE card in any of them opens it), **chosen students** (`STUDENTS`: `studentIds`, no card needed) or **all students** (`PUBLIC`). `batchId` stays as the first batch, so older papers need no migration; read them with `batchIdsOf()`. A paper for chosen students is "not found" for everyone else. Someone who already started one keeps it after being taken off the list. | One paper for Theory and Revision without copies, and extra papers for a small group. Losing a mark because a list changed would be wrong. |
| D-49 | Tutes and lessons get the same three answers as papers (D-48), through the same picker and `src/lib/audience.ts` / `audience-server.ts`. Free stays **everyone**, on the home page. Those given by name are listed under "For you" on My classes (API: `GET /api/v1/given`) and open only for the students on the list; taking someone off closes it for them. Materials can now be edited (`/admin/materials/[id]`): name, details and who can open them. The file itself stays, and cannot move between free and paid. | One tute for Theory and Revision without a second upload, also for tutes uploaded before. Free files are in the public bucket, so moving one to paid would leave the old link open. |
| D-50 | The public pages (home, free materials, `/app`, header, footer, 404) follow the same `lms_lang` cookie as the student area. Their text is in `src/lib/i18n/site-{en,si}.ts`, read with `getSiteT()`. `/app` shows one language at a time, no longer both. On phones the header keeps the language switch and Log in; the light/dark button moves to the footer and Register stays on the page and behind Log in. | Parents and new students land here first. Same addresses keep links simple; the cost is that search engines index only the English text. |
| D-51 | Settings has optional Sinhala boxes for the home page text: badge, tagline, teacher name, qualifications, subject, points and schedule. They are `…Si` fields next to the English ones (as `subjectSi` already was), never required; `localizeSite()` in `src/lib/site.ts` falls back to English field by field. An empty English badge hides it in both languages. Settings saved before this keep empty Sinhala boxes instead of the defaults' Sinhala, which would translate someone else's text. | The owner can translate a bit at a time, and nothing on the page ever goes missing. |
| D-52 | The language is also on the account (`auth_user.lang`, server-set). A device's own choice wins; a device without one takes the account's at sign-in. The account changes only when the student switches while signed in, or when it has none. The app follows the same rule through `/api/v1/me` and `POST /api/v1/me/lang`. Tab titles follow the language, `<html lang>` says it, and the teacher area is marked English. | A student sets it once. Letting an old device overwrite the account at every sign-in would undo a newer choice. |
| D-53 | The teacher area is in Sinhala too, with the same switch, cookie and account language. Its text is keyed by the English sentence (`tr("Save changes")`, `src/lib/i18n/admin-si.ts`) instead of the named keys of the student dictionaries, and kept out of the student pages and the app. Ready-made reasons are saved in English and shown in the reader's language. The CSV export and SMS stay English. | About 460 texts: the pages stay readable, and a missing translation fails `tsc`. |
| D-54 | Peacock blue brand with marigold for the one next step on a screen, on the website and in the app. New tokens `hero` and `cta`. Steps and colour rules: `docs/plans/0002-design-refresh.md` | Owner's choice; stays clear of green, amber and red, which mean active, waiting and wrong |

## Phase 1 — setup, auth, layouts

| Slice | What | Done when |
|-------|------|-----------|
| ✅ 1.1 | Scaffold, Tailwind v4 + shadcn-style UI kit, fonts, theme tokens | `npm run build` passes |
| ✅ 1.2 | Mongo connection, dev DB script, Better Auth with custom fields, `studentCode` counter, `auth:set-role` script | Sign-up creates a user with `role: STUDENT` and a code |
| ✅ 1.3 | `/login`, `/register` (email-or-mobile + password, school, district, exam year) | Both work in the browser; errors shown inline |
| ✅ 1.4 | `proxy.ts` + `requireRole`; `/dashboard` and `/admin` layouts with nav (bottom tab bar on mobile, sidebar on desktop), sign-out; role-based landing | A student cannot open `/admin`; an admin landing goes to `/admin` |
| ✅ 1.5 | Public home `/` (hero, schedule, free materials from `Material` where `visibility: PUBLIC`) and `/materials` archive with type/year filter | Renders with an empty DB and with seeded materials |

Extra in Phase 1: `/admin/students` (list + search by name, email, mobile, code) and `npm run seed:demo` (3 batches, 7 public materials).

## Phase 2 — batches, materials, cards and payments

- ✅ 2.1 R2 helper (`src/lib/r2.ts`): public put, private put, 5-min presigned GET, presigned PUT for browser uploads.
- ✅ 2.2 Admin batches CRUD.
- ✅ 2.3 Admin material uploader (PUBLIC → public bucket; PAID → private bucket + batch + month).
- ✅ 2.4 `StudentCard` + `Payment` models; `grantCard()` service shared by slip approval, cash marking and (later) PayHere.
- ✅ 2.5 Student slip upload (`browser-image-compression`, 1600px / 0.8 MB) and payments history.
- ✅ 2.6 Admin slip approval queue (approve / reject with reason) and cash marking (search by name, email, phone, code).
- ✅ 2.7 Student classes view with lock state; `/api/files/[id]` gate that checks an ACTIVE card before presigning.

Phase 2 known gaps: uploads that are never saved (abandoned forms, refused duplicate slips) stay in storage — needs an orphan sweep; bank details on the payments page are placeholders (Q-1).

## Phase 3 — MCQ engine and essay marking

- ✅ 3.1 Exam model + admin MCQ builder (picture per question, 4–5 options, explanation, timer, move up/down).
- ✅ 3.2 Student timed MCQ player (server clock, answer saved per tap, server-side grading, review screen with explanations).
- ✅ 3.3 Essay paper creator (PDF/image paper) + student multi-photo uploader (camera/gallery, 1200×1600 compression, reorder, re-send until marked).
- ✅ 3.4 Admin marking: queue with paper filter, zoom/rotate/pan viewer with keyboard keys, marks + feedback + marked pages, "Save & next".

Phase 3 known gaps: no orphan sweep for abandoned question pictures or answer photos (same as Phase 2); the marking viewer shows images only (a student can't upload a PDF answer).

## Phase 4 — PayHere and polish

- ✅ 4.1 Checkout (server-built hash), `/api/webhooks/payhere` with `md5sig` + amount check, `status_code === 2` → `grantCard()`; return page; `npm run payhere:notify` simulator; docs/payments.md.
- ✅ 4.2 Admin revenue-by-month chart (6 months, method split), robots/sitemap/Open Graph, noindex on `/dashboard` and `/admin`, Dockerfile + `/api/health` for Dokploy (docs/deploy.md).

Phase 4 still to do (owner): sandbox payment end to end on a public URL, then the live merchant (docs/payments.md "Going live"); no in-app refund button.

## Phase 5 — teacher tools and cleanup (built 2026-12-08)

- ✅ 5.1 Student profile `/admin/students/[id]` (rows in the Students table link to it): details, cards by batch × month, payments, exam results.
- ✅ 5.2 Revoke a card (ACTIVE → EXPIRED with a note) and restore it only while its payment is COMPLETED; "Mark refunded" on a payment (`refundedAt`, `refundedBy`, `refundNote`), which revokes the card that payment paid for and drops it from revenue. Needed for PayHere double payments and chargebacks handled outside the app.
- ✅ 5.3 Unused-upload sweep at `/admin/storage` (D-23; a page, not a script, because the storage drivers are server-only and the image has no scripts), using a new `list(bucket, prefix)` on both drivers.
- ✅ 5.4 Small fixes: the essay "Send N page(s) again" button stays disabled until the pages change.

Not in Phase 5: PDF answer uploads, SMS OTP (Q-2, done in Phase 6), multi-month payments (Q-3).

## Phase 6 — SMS codes (Q-2)

- [x] 6.1 SMS layer (D-24): console + FitSMS providers, GSM-7/Unicode segment counting, caps, `sms_log`.
- [x] 6.2 Codes (D-25): `otp_codes` issue/verify/consume with unit tests.
- [x] 6.3 Sign-up with mobile code (D-26): two-step register form, hook enforcement.
- [x] 6.4 Forgot password by SMS (D-27): `/forgot-password`, link from login.
- Owner: FitSMS account + token, approved sender ID, `SMS_PROVIDER=fitsms` in Dokploy.

## Phase 7 — owner tools: settings, notices, terms, PDF answers

- [x] 7.1 Editable institute details (D-28): `settings` doc, `getSite()`, `/admin/settings`, teacher photo.
- [x] 7.2 SMS notices (D-30): switches in settings; approve/reject/cash/marked hooks.
- [x] 7.3 Multi-month payments (D-29): `groupId`, month count on slip, PayHere and cash forms, grouped slip queue.
- [x] 7.4 PDF essay answers (D-31): `answer-pdf` intent, uploader choice, marking viewer.

## Phase 8 — announcements, accounts, Sinhala, tests

- [x] 8.1 Announcements (D-32): model, `/admin/announcements`, dashboard list, optional SMS broadcast.
- [x] 8.2 Payment CSV export (D-33) and backups (D-34): export route + button, `scripts/backup.sh`, `docs/backups.md`.
- [x] 8.3 Sinhala student interface (D-35): dictionaries, `getT`/`useT`, switcher, student pages and auth forms. Month names come from a fixed table (phone browsers often lack Sinhala locale data). See `docs/i18n.md`.
- [x] 8.4 End-to-end tests (D-36): Playwright config, isolated server, flows above. 11 tests, about 33 s; see `docs/testing.md`.
- [x] 8.5 Dark mode (D-37): palette, head script, header toggles, e2e test.

## Phase 9 — answer sheets

- [x] 9.1 Model, pure marking rules, server rules (D-38 – D-41).
- [x] 9.2 Teacher: sheet builder with answer key, opening and closing time.
- [x] 9.3 Student: answer sheet with timer, results after closing, Sinhala.
- [x] 9.4 Marking written answers.
- [x] 9.5 The same question kinds, marks and optional times on MCQ papers (D-42).
- [x] 9.6 Sections and writing spaces on answer sheets, for write-only papers (D-43).

## Open questions

- Q-1 Teacher/institute name, subject, photo and class schedule for the home page → editable by the owner at `/admin/settings` (D-28); placeholder until filled in.
- Q-2 ~~SMS gateway for OTP~~ → FitSMS, Phase 6 (D-24 – D-27).
- Q-3 ~~Can one payment cover several months?~~ → yes, 1–6 consecutive months, one payment row per month (D-29). Term discounts are not supported yet.
