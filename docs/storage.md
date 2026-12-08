# File storage

Two Cloudflare R2 buckets (spec §2):

| Bucket | Holds | Access |
|---|---|---|
| `R2_PUBLIC_BUCKET` | Free materials | Permanent URL under `R2_PUBLIC_BASE_URL` (bucket public domain) |
| `R2_PRIVATE_BUCKET` | Paid tutes/papers, bank slips, answer photos | 5-minute presigned GET, only after a server check |

## Upload flow

1. Browser `POST /api/uploads` `{ intent, contentType, fileName, size, visibility? }` → the server checks role, type and size and returns a presigned `PUT` URL and a key.
2. Browser `PUT`s the file straight to storage (progress bar, no app-server bandwidth).
3. The form's server action calls `verifyUpload()` (key prefix/owner, object exists, size and type) before saving the record.

Intents live in `src/lib/uploads/intents.ts`. Slip keys are owner-scoped: `slips/<userId>/…`.

## R2 bucket CORS (both buckets)

Browser uploads need this CORS rule on each bucket (R2 → bucket → Settings → CORS):

```json
[
  {
    "AllowedOrigins": ["https://your-domain.lk", "http://localhost:4500"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

## Local development without R2

With any `R2_*` variable missing, the app uses the local driver (plan 0001 D-13): files go to `.data/storage/<bucket>/`, and signed URLs point at `/api/storage/local?t=…` (HMAC-signed with `BETTER_AUTH_SECRET`, same expiry rules). Production refuses the local driver unless `STORAGE_DRIVER=local` is set on purpose.
