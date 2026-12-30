# Deploying on Dokploy

Plan 0001 D-6, D-21. The repo's `Dockerfile` builds a Next.js standalone server
(node:22-slim, runs as a non-root user, port **4500**, health check on `/api/health`).

## Dokploy application

- **Build type:** Dockerfile (path `Dockerfile`).
- **Build arguments:** `NEXT_PUBLIC_APP_URL=https://your-domain` (baked into the browser bundle).
  The build needs no database and no secrets.
- **Environment (runtime):**
  ```
  MONGODB_URI=mongodb://…/lms?replicaSet=rs0   # must be a replica set: payments use transactions
  BETTER_AUTH_SECRET=…                         # openssl rand -base64 32
  BETTER_AUTH_URL=https://your-domain
  NEXT_PUBLIC_APP_URL=https://your-domain
  R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_PUBLIC_BUCKET / R2_PRIVATE_BUCKET / R2_PUBLIC_BASE_URL
  PAYHERE_MERCHANT_ID / PAYHERE_MERCHANT_SECRET / PAYHERE_MODE   # optional, docs/payments.md
  SMS_PROVIDER=fitsms / FITSMS_API_TOKEN / SMS_SENDER_ID / SMS_DAILY_CAP   # required, docs/sms.md
  STUDENT_APP_MIN_VERSION=   # optional, default 1.0.0: older student app versions are asked to update (D-44)
  ```
- **Domain:** container port 4500, HTTPS on.
- **Volume:** only if R2 is not set: set `STORAGE_DRIVER=local` (production refuses to start
  storage without R2 otherwise) and mount a volume at `/app/.data`. Use R2 in production.
- **Backups:** set up Dokploy database backups to their own R2 bucket before real students sign
  up: [docs/backups.md](backups.md) (D-34).
- **Unused uploads:** Overview → *Storage* lists uploads older than 24 h that no record uses and
  deletes them on request (D-23).

## First deploy

1. Deploy; `GET /api/health` should return `{"ok":true}` (it pings MongoDB).
2. Register the teacher's account on the site, then promote it from a machine that can reach
   the database (the runtime image has no scripts):
   `MONGODB_URI=… npm run auth:set-role -- --email=… --role=ADMIN`.
3. Indexes: auth indexes are made on server start, model indexes by Mongoose on first use;
   `MONGODB_URI=… npm run db:indexes` makes them all at once.

## Local image check

```bash
docker build --build-arg NEXT_PUBLIC_APP_URL=http://localhost:4600 -t lms .
docker run --rm -p 4600:4500 -e MONGODB_URI=mongodb://host.docker.internal:27128/lms?replicaSet=rs0&directConnection=true \
  -e BETTER_AUTH_SECRET=… -e BETTER_AUTH_URL=http://localhost:4600 lms
```

`package-lock.json` must satisfy the image's npm (`npm ci` there is stricter than some local
npm versions). If the build fails at `npm ci`, regenerate the lockfile with the image's npm:
`docker run --rm -v "$PWD:/w" -w /w node:22-slim npm install --package-lock-only`.
