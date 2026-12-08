import { MongoClient } from "mongodb";

/**
 * One native MongoClient per server process (kept across hot reloads). Better
 * Auth, indexes and counters use it; app models use Mongoose (./mongoose.ts).
 * The driver connects lazily on the first query, so importing this at build
 * time (Docker on Dokploy, no database) is safe.
 */
const globalForMongo = globalThis as unknown as { __lmsMongo?: MongoClient };

export function mongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (uri) return uri;
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("MONGODB_URI is not set");
  }
  return "mongodb://127.0.0.1:27128/lms-unconfigured";
}

export function getMongoClient(): MongoClient {
  globalForMongo.__lmsMongo ??= new MongoClient(mongoUri(), { maxPoolSize: 10, family: 4 });
  return globalForMongo.__lmsMongo;
}

export function getDb() {
  return getMongoClient().db();
}
