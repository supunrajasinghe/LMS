/**
 * Hands notifications to Expo's push service, which passes them to Google and
 * Apple (plan 0001 D-46). https://docs.expo.dev/push-notifications/sending-notifications/
 */
import { getDb } from "@/lib/db/mongo";

export type Outgoing = { to: string; title: string; body: string; path: string };
/** One per message, in order. `gone`: the app was removed from that phone. */
export type Ticket = { ok: true; id: string } | { ok: false; gone: boolean; error: string };
export type PushProvider = {
  name: string;
  /** At most MAX_PER_REQUEST messages. */
  send(messages: Outgoing[]): Promise<Ticket[]>;
  /** What happened to earlier tickets; ones not known yet are left out. At most 1000. */
  receipts(ids: string[]): Promise<Map<string, Ticket>>;
};

export const MAX_PER_REQUEST = 100;
const API = "https://exp.host/--/api/v2/push";

type ExpoStatus = { status: "ok"; id?: string } | { status: "error"; message?: string; details?: { error?: string } };

function ticket(s: ExpoStatus | undefined, id = ""): Ticket {
  if (s?.status === "ok") return { ok: true, id: s.id ?? id };
  return { ok: false, gone: s?.details?.error === "DeviceNotRegistered", error: s?.details?.error ?? s?.message ?? "no answer" };
}

export function expoProvider(accessToken?: string, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): PushProvider {
  /** Tries again when Expo is busy or down; a message it refuses is not sent twice. */
  async function call<T>(path: string, body: unknown): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`${API}/${path}`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) return ((await res.json()) as { data: T }).data;
      const busy = res.status === 429 || res.status >= 500;
      if (!busy || attempt === 2) throw new Error(`Expo push: ${res.status} ${(await res.text()).slice(0, 200)}`);
      await wait(1000 * 2 ** attempt);
    }
  }
  return {
    name: "expo",
    async send(messages) {
      const data = await call<ExpoStatus[]>(
        "send",
        messages.map((m) => ({ to: m.to, title: m.title, body: m.body, data: { path: m.path }, sound: "default", channelId: "default", priority: "high", ttl: 86400 })),
      );
      return messages.map((_, i) => ticket(data[i]));
    },
    async receipts(ids) {
      const data = await call<Record<string, ExpoStatus>>("getReceipts", { ids });
      return new Map(Object.entries(data).map(([id, s]) => [id, ticket(s, id)]));
    },
  };
}

/** Development: prints, and with PUSH_TEST_OUTBOX=1 also keeps each message for the end-to-end tests. */
const consoleProvider: PushProvider = {
  name: "console",
  async send(messages) {
    for (const m of messages) console.info(`[push:console] ${m.to} ← ${m.title}: ${m.body} (${m.path})`);
    if (process.env.PUSH_TEST_OUTBOX === "1") await getDb().collection("push_outbox").insertMany(messages.map((m) => ({ ...m, at: new Date() })));
    return messages.map((m) => (m.to.includes("gone") ? { ok: false, gone: true, error: "DeviceNotRegistered" } : { ok: true, id: "" }));
  },
  receipts: async () => new Map(),
};

/** Expo in production, the log elsewhere, unless PUSH_PROVIDER says otherwise. */
export function pushProvider(env: NodeJS.ProcessEnv = process.env): PushProvider {
  const name = env.PUSH_PROVIDER || (env.NODE_ENV === "production" ? "expo" : "console");
  if (name === "expo") return expoProvider(env.EXPO_ACCESS_TOKEN || undefined);
  if (name === "console") return consoleProvider;
  throw new Error(`Unknown PUSH_PROVIDER "${name}"`);
}
