/**
 * Runs before the end-to-end dev server starts (D-36): empties the e2e
 * database and its file storage so every run begins clean.
 */
import { rm } from "node:fs/promises";
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri || !/\/lms_e2e(\?|$)/.test(uri)) {
  console.error("[e2e] refusing to reset: MONGODB_URI must point at the lms_e2e database");
  process.exit(1);
}
const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 5000 });
await client.db().dropDatabase();
await client.close();
await rm(process.env.LOCAL_STORAGE_DIR ?? ".data/e2e-storage", { recursive: true, force: true });
console.log("[e2e] database and storage reset");
