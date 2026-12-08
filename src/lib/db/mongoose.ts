import mongoose from "mongoose";
import { mongoUri } from "./mongo";

/** One Mongoose connection per server process, kept across hot reloads in dev. */
type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const globalForMongoose = globalThis as unknown as { __lmsMongoose?: Cache };
const cache: Cache = globalForMongoose.__lmsMongoose ?? { conn: null, promise: null };
globalForMongoose.__lmsMongoose = cache;

export async function connectDb(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  if (mongoose.connection.readyState === 1) return (cache.conn = mongoose);
  cache.promise ??= mongoose.connect(mongoUri(), { serverSelectionTimeoutMS: 5_000 });
  try {
    cache.conn = await cache.promise;
  } catch (error) {
    cache.promise = null;
    throw error;
  }
  return cache.conn;
}
