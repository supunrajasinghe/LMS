/** Runs once when the server starts: makes sure the auth indexes exist. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.MONGODB_URI) return;
  const { getDb } = await import("@/lib/db/mongo");
  const { ensureAuthIndexes } = await import("@/lib/db/indexes");
  try {
    await ensureAuthIndexes(getDb());
  } catch (error) {
    console.error("[startup] ensureAuthIndexes failed:", error);
  }
}
