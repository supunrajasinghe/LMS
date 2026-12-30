# LMS — Sri Lankan tuition classes

Next.js 16 · MongoDB (Mongoose) · Better Auth · Tailwind v4 + shadcn/ui · Cloudflare R2.
Product spec: [CLAUDE.md](CLAUDE.md). Build plan and decisions: [docs/plans/0001-lms-master-plan.md](docs/plans/0001-lms-master-plan.md).

## Run locally

```bash
npm install
cp .env.example .env.local        # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
npm run db:dev                     # terminal 1: MongoDB replica set on :27128, data in .data/
npm run db:indexes && npm run seed:demo && npm run seed:users
npm run dev                        # terminal 2: http://localhost:4500
```

`seed:users` creates a sample teacher and student from the `SEED_*` values
in `.env.example`, so you can log in straight away:

| Role | Mobile | Password |
|---|---|---|
| Teacher (`ADMIN`) | 0770000001 | `Admin#Demo2026` |
| Student | 0770000002 | `Student#Demo2026` |

Change them in `.env.local` and run it again to reset. The script only runs
against a local database.

For a real teacher: register normally, then

```bash
npm run auth:set-role -- --phone=07XXXXXXXX --role=ADMIN
```

Students land on `/dashboard`, teachers (`ADMIN`) on `/admin`.

Online payments: [docs/payments.md](docs/payments.md). Deploying: [docs/deploy.md](docs/deploy.md).

Without `R2_*` variables, files are kept in `.data/storage` by a local driver (see [docs/storage.md](docs/storage.md), which also has the R2 CORS rule).

## Light and dark

The site follows the phone or computer setting until someone presses the sun/moon button in a header. That choice is then kept in the browser (`lms_theme` in localStorage). See D-37 in `docs/plans/0001-lms-master-plan.md`.

## Scripts

| Script | What |
|---|---|
| `dev` / `build` / `start` | Next.js on port 4500 (`output: "standalone"` for Dokploy) |
| `typecheck` / `lint` | `tsc --noEmit` / ESLint |
| `db:dev` | Local single-node replica set (no MongoDB install needed) |
| `db:indexes` | Auth + model indexes (also run on server start) |
| `seed:demo` | Demo batches and free materials (local DB only) |
| `seed:users` | Sample teacher + student from `SEED_*` (local DB only; rerun resets their passwords) |
| `seed:test` | A full class of test data after the two above: 24 students, papers in every state, marks, payments, PDFs (local DB and local files only; rerun starts its own records over) |
| `test` / `e2e` | Unit tests / Playwright end-to-end ([docs/testing.md](docs/testing.md)) |
| `payhere:notify` | Fake a signed PayHere notify against the local app ([docs/payments.md](docs/payments.md)) |
| `auth:set-role` | `--email=…` or `--phone=…` with `--role=ADMIN\|STUDENT`; clears that user's sessions |
