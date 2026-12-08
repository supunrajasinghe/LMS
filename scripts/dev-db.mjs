// Local development database: a single-node MongoDB replica set on port 27128
// (plan 0001 D-10), data kept in .data/mongo between runs. No MongoDB install
// needed: mongodb-memory-server downloads the binary once.
// Run: npm run db:dev   (keep it running next to npm run dev)
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dbPath = path.join(root, ".data", "mongo");
const PORT = Number(process.env.DEV_DB_PORT ?? 27128);

await mkdir(dbPath, { recursive: true });
const replSet = await MongoMemoryReplSet.create({
  replSet: { name: "rs0", count: 1, storageEngine: "wiredTiger" },
  instanceOpts: [{ port: PORT, dbPath }],
});

console.log(
  `Dev MongoDB replica set ready. Put this in .env.local:\nMONGODB_URI=${replSet.getUri("lms")}`,
);

const stop = async () => {
  await replSet.stop({ doCleanup: false });
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
