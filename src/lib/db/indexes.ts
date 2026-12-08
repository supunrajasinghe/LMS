import type { Db } from "mongodb";

/**
 * Indexes for Better Auth's collections (its MongoDB adapter creates none)
 * and the counters. Idempotent; runs on server start (instrumentation.ts)
 * and from `npm run db:indexes`. Mongoose models declare their own.
 */
export async function ensureAuthIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection("auth_user").createIndex({ email: 1 }, { unique: true }),
    db.collection("auth_user").createIndex(
      { phoneNumber: 1 },
      { unique: true, partialFilterExpression: { phoneNumber: { $type: "string" } } },
    ),
    db.collection("auth_user").createIndex(
      { studentCode: 1 },
      { unique: true, partialFilterExpression: { studentCode: { $type: "string" } } },
    ),
    db.collection("auth_user").createIndex({ role: 1, createdAt: -1 }),
    db.collection("auth_session").createIndex({ token: 1 }, { unique: true }),
    db.collection("auth_session").createIndex({ userId: 1 }),
    db.collection("auth_session").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("auth_account").createIndex({ userId: 1 }),
    db.collection("auth_verification").createIndex({ identifier: 1 }),
    db.collection("auth_verification").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
}
