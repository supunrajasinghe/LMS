import "server-only";
import { getDb } from "@/lib/db/mongo";

/**
 * Limits wrong passwords (plan 0001 D-44). Sign-in runs through `auth.api`,
 * which Better Auth's own rate limit does not see, so it is counted here for
 * the website form and the app alike: per account, and per network with room
 * for a school or a mobile operator sharing one address.
 */
export class LoginLimitError extends Error {
  constructor() {
    super("Too many wrong passwords. Wait 15 minutes, or set a new password.");
  }
}

export const MAX_PER_ACCOUNT = 10;
export const MAX_PER_NETWORK = 60;
const WINDOW_MS = 15 * 60_000;

type Counter = { _id: string; n: number; expiresAt: Date };

let indexReady: Promise<unknown> | null = null;
function counters() {
  const c = getDb().collection<Counter>("login_attempts");
  indexReady ??= c.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch((error) => {
    indexReady = null;
    console.error("[auth] login_attempts index failed:", error);
  });
  return c;
}

const accountKey = (account: string) => `account:${account}`;

/** Counts one try, starting a new window when the last one is over. Returns the tries so far. */
async function hit(id: string, now: Date): Promise<number> {
  const live = { $gt: ["$expiresAt", now] };
  const update = [
    {
      $set: {
        n: { $cond: [live, { $add: ["$n", 1] }, 1] },
        expiresAt: { $cond: [live, "$expiresAt", new Date(now.getTime() + WINDOW_MS)] },
      },
    },
  ];
  for (let attempt = 0; ; attempt++) {
    try {
      const doc = await counters().findOneAndUpdate({ _id: id }, update, { upsert: true, returnDocument: "after" });
      return doc?.n ?? 1;
    } catch (error) {
      // Two first tries at once: the second one updates.
      if ((error as { code?: number }).code !== 11000 || attempt > 0) throw error;
    }
  }
}

/**
 * Counted before the password is checked, so tries sent at the same moment
 * can't slip past the limit. Call the returned function after a right password.
 */
export async function countLogin(account: string, network: string | null): Promise<() => Promise<void>> {
  const now = new Date();
  const networkId = network ? `network:${network}` : null;
  const [byAccount, byNetwork] = await Promise.all([hit(accountKey(account), now), networkId ? hit(networkId, now) : 0]);
  if (byAccount > MAX_PER_ACCOUNT || byNetwork > MAX_PER_NETWORK) throw new LoginLimitError();
  return async () => {
    await Promise.all([clearLoginLimit(account), networkId ? counters().updateOne({ _id: networkId }, { $inc: { n: -1 } }) : null]);
  };
}

export async function clearLoginLimit(account: string): Promise<void> {
  await counters().deleteOne({ _id: accountKey(account) });
}

/** The visitor's address as the reverse proxy reports it; null when there is no proxy (local development). */
export function networkOf(headers: Headers): string | null {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}
