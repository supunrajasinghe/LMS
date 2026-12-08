/**
 * Sample sign-ins for local development: one ADMIN (teacher) and one STUDENT,
 * from the SEED_* values in .env.local, or the samples in .env.example.
 * Idempotent: an existing account (same mobile) keeps its data and gets the
 * role and password reset. Refuses a non-local database or production.
 *
 *   npm run seed:users
 */
import { readFileSync } from "node:fs";
import { config, parse } from "dotenv";
config({ path: ".env.local" });
config();

import { hashPassword } from "better-auth/crypto";
import { MongoClient, type Db } from "mongodb";
import { examYearOptions, normalizeSriLankaMobile, placeholderEmailFor } from "../src/lib/auth/fields";
import { nextStudentCode } from "../src/lib/auth/studentCode";

// Fall back to the samples in .env.example for any SEED_* not set.
const samples = parse(readFileSync(".env.example"));
const env = (k: string) => process.env[k] || samples[k] || "";

type Seed = { role: "ADMIN" | "STUDENT"; name: string; mobile: string; password: string };

async function upsert(db: Db, s: Seed) {
  const phone = normalizeSriLankaMobile(s.mobile);
  if (!phone) throw new Error(`${s.role}: "${s.mobile}" is not a Sri Lankan mobile number`);
  if (s.password.length < 8) throw new Error(`${s.role}: the password needs at least 8 characters`);
  const users = db.collection("auth_user");
  const accounts = db.collection("auth_account");
  const now = new Date();
  const hash = await hashPassword(s.password);

  let user = await users.findOne({ phoneNumber: phone });
  if (user) {
    await users.updateOne({ _id: user._id }, { $set: { role: s.role, updatedAt: now } });
  } else {
    const examYear = examYearOptions()[1];
    const doc = {
      name: s.name,
      email: placeholderEmailFor(phone),
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
      role: s.role,
      phoneNumber: phone,
      phoneVerifiedAt: now,
      school: s.role === "STUDENT" ? "Demo College" : null,
      district: "Colombo",
      examYear,
      ...(s.role === "STUDENT" ? { studentCode: await nextStudentCode(db, examYear) } : {}),
    };
    const res = await users.insertOne(doc);
    user = { _id: res.insertedId, ...doc };
  }

  const cred = { userId: user._id, providerId: "credential" };
  if (await accounts.findOne(cred)) {
    await accounts.updateOne(cred, { $set: { password: hash, updatedAt: now } });
  } else {
    await accounts.insertOne({ ...cred, accountId: String(user._id), password: hash, createdAt: now, updatedAt: now });
  }
  console.log(`${s.role.padEnd(7)} ${user.name} · ${s.mobile}${user.studentCode ? ` · ${user.studentCode}` : ""}`);
}

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Not in production.");
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (.env.local)");
  if (!/127\.0\.0\.1|localhost/.test(uri)) throw new Error("Not a local database: sample accounts are for development only.");

  const client = await MongoClient.connect(uri);
  try {
    const db = client.db();
    await upsert(db, { role: "ADMIN", name: env("SEED_ADMIN_NAME") || "Demo Teacher", mobile: env("SEED_ADMIN_MOBILE"), password: env("SEED_ADMIN_PASSWORD") });
    await upsert(db, { role: "STUDENT", name: env("SEED_STUDENT_NAME") || "Demo Student", mobile: env("SEED_STUDENT_MOBILE"), password: env("SEED_STUDENT_PASSWORD") });
    console.log("Log in at /login with the mobile number and the password from SEED_* (.env.local or .env.example).");
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
