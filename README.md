# LMS — Sri Lankan tuition classes

Next.js 16 · MongoDB (Mongoose) · Better Auth · Tailwind v4 + shadcn/ui · Cloudflare R2.
Product spec: [CLAUDE.md](CLAUDE.md). Build plan and decisions: [docs/plans/0001-lms-master-plan.md](docs/plans/0001-lms-master-plan.md).

## Run locally

```bash
npm install
cp .env.example .env.local        # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
npm run db:dev                     # terminal 1: MongoDB replica set on :27128, data in .data/
npm run db:indexes && npm run seed:demo
npm run dev                        # terminal 2: http://localhost:4500
```

Make the first teacher: register normally, then

```bash
npm run auth:set-role -- --phone=07XXXXXXXX --role=ADMIN
```

Students land on `/dashboard`, teachers (`ADMIN`) on `/admin`.

Online payments: [docs/payments.md](docs/payments.md). Deploying: [docs/deploy.md](docs/deploy.md).

Without `R2_*` variables, files are kept in `.data/storage` by a local driver (see [docs/storage.md](docs/storage.md), which also has the R2 CORS rule).

## Scripts

| Script | What |
|---|---|
| `dev` / `build` / `start` | Next.js on port 4500 (`output: "standalone"` for Dokploy) |
| `typecheck` / `lint` | `tsc --noEmit` / ESLint |
| `db:dev` | Local single-node replica set (no MongoDB install needed) |
| `db:indexes` | Auth + model indexes (also run on server start) |
| `seed:demo` | Demo batches and free materials (local DB only) |
| `payhere:notify` | Fake a signed PayHere notify against the local app ([docs/payments.md](docs/payments.md)) |
| `auth:set-role` | `--email=…` or `--phone=…` with `--role=ADMIN\|STUDENT`; clears that user's sessions |
