# Backups

The database holds every payment, card, mark and student account. Decision: plan 0001 D-34.
Uploaded files (slips, tutes, answer photos) live in R2, not in the database, and are not in
these backups.

## Daily: Dokploy database backups (recommended)

If MongoDB runs as a Dokploy database service:

1. Create an R2 bucket just for backups (not the public or private app buckets) and an API
   token that can write to it.
2. In Dokploy, **Settings → S3 Destinations → Add**: R2's S3 endpoint
   (`https://<account-id>.r2.cloudflarestorage.com`), the bucket, the key pair, region `auto`.
3. Open the MongoDB service → **Backups → Create backup**: the destination above, database
   `lms`, schedule `0 21 * * *` (02:30 in Colombo), keep the latest **14**.
4. Run it once by hand and check the archive appears in the bucket.

If MongoDB is not a Dokploy service (for example a shared instance), run the script below
from cron on the VPS instead, and copy the folder off the server (for example `rclone sync` to
the backup bucket).

## By hand: `scripts/backup.sh`

Before a risky change (a migration, a big import), take a copy:

```bash
MONGODB_URI='mongodb://…/lms?replicaSet=rs0' npm run db:backup
```

It writes `backups/lms-<UTC time>.archive.gz` (`mongodump --archive --gzip` through the
`mongo:7` image, so only Docker is needed) and keeps the newest 14. Pass a folder and a count to
change that: `bash scripts/backup.sh /var/backups/lms 30`. The `backups/` folder is in
`.gitignore` and `.dockerignore`: the archives contain students' personal data.

## Restore

Restore into a **scratch database first** and look at it before touching the real one:

```bash
docker run --rm -v "$PWD/backups:/backup" mongo:7 mongorestore \
  --uri='mongodb://…/?replicaSet=rs0' --archive=/backup/lms-….archive.gz --gzip \
  --nsFrom='lms.*' --nsTo='lms_restore_test.*'
```

When it looks right, stop the app (so nothing writes meanwhile), then restore over `lms` with
`--drop` (drops each collection before loading it) and without the `--ns*` flags, and start
the app again. Sessions in the backup are restored too, so people stay signed in.

Tested 2026-12-08 against the dev database: every collection's count matched after a
restore into `lms_restore_test`.
