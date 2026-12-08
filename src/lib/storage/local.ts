import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { PRIVATE_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS, type Bucket, type StorageDriver } from "./types";

/**
 * Development stand-in for R2 (plan 0001 D-13): files under .data/storage
 * (or LOCAL_STORAGE_DIR, which the end-to-end tests use), served through
 * /api/storage/* with the same short-lived signed-URL rules, so the whole
 * flow can be exercised without cloud credentials.
 */
// The override is marked for the build tracer: a path from the environment
// would otherwise pull the whole project into the standalone bundle.
const ROOT = process.env.LOCAL_STORAGE_DIR
  ? path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.LOCAL_STORAGE_DIR)
  : path.join(process.cwd(), ".data", "storage");

export type LocalToken = {
  op: "get" | "put";
  b: Bucket;
  k: string;
  exp: number;
  ct?: string;
  dn?: string;
};

function secret() {
  return process.env.BETTER_AUTH_SECRET ?? "dev-only-secret-change-me-dev-only-secret-change-me";
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function encodeToken(t: LocalToken): string {
  const payload = Buffer.from(JSON.stringify(t)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeToken(token: string): LocalToken | null {
  const [payload, mac] = token.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const t = JSON.parse(Buffer.from(payload, "base64url").toString()) as LocalToken;
  return t.exp > Date.now() / 1000 ? t : null;
}

/** Resolves a key inside the bucket folder; refuses anything that escapes it. */
export function localPath(bucket: Bucket, key: string): string {
  const base = path.join(ROOT, bucket);
  const full = path.resolve(base, key);
  if (!full.startsWith(base + path.sep)) throw new Error("Bad storage key");
  return full;
}

export async function writeLocal(bucket: Bucket, key: string, body: Buffer, contentType: string) {
  const file = localPath(bucket, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
  await writeFile(`${file}.meta.json`, JSON.stringify({ contentType }));
}

export async function readLocal(bucket: Bucket, key: string) {
  const file = localPath(bucket, key);
  const [body, meta] = await Promise.all([
    readFile(file),
    readFile(`${file}.meta.json`, "utf8").then((s) => JSON.parse(s) as { contentType?: string }).catch(() => ({})),
  ]);
  return { body, contentType: (meta as { contentType?: string }).contentType ?? "application/octet-stream" };
}

export function createLocalDriver(appUrl: string): StorageDriver {
  const now = () => Math.floor(Date.now() / 1000);
  return {
    name: "local",
    async signedPutUrl(bucket, key, { contentType, expiresIn = UPLOAD_URL_TTL_SECONDS }) {
      const t = encodeToken({ op: "put", b: bucket, k: key, exp: now() + expiresIn, ct: contentType });
      return { url: `${appUrl}/api/storage/local?t=${t}`, method: "PUT", headers: { "Content-Type": contentType } };
    },
    async signedGetUrl(bucket, key, { expiresIn = PRIVATE_URL_TTL_SECONDS, downloadName } = {}) {
      const t = encodeToken({ op: "get", b: bucket, k: key, exp: now() + expiresIn, dn: downloadName });
      return `${appUrl}/api/storage/local?t=${t}`;
    },
    async head(bucket, key) {
      try {
        const file = localPath(bucket, key);
        const [s, meta] = await Promise.all([
          stat(file),
          readFile(`${file}.meta.json`, "utf8").then((x) => JSON.parse(x) as { contentType?: string }).catch(() => ({})),
        ]);
        return { size: s.size, contentType: (meta as { contentType?: string }).contentType ?? null };
      } catch {
        return null;
      }
    },
    async delete(bucket, key) {
      const file = localPath(bucket, key);
      await rm(file, { force: true });
      await rm(`${file}.meta.json`, { force: true });
    },
    async *list(bucket, prefix) {
      const base = path.join(ROOT, bucket);
      const start = path.join(base, prefix);
      let entries: string[];
      try {
        entries = (await readdir(start, { recursive: true })) as string[];
      } catch {
        return;
      }
      for (const rel of entries) {
        if (rel.endsWith(".meta.json")) continue;
        const full = path.join(start, rel);
        const s = await stat(full).catch(() => null);
        if (!s?.isFile()) continue;
        yield { key: path.relative(base, full).split(path.sep).join("/"), size: s.size, lastModified: s.mtime };
      }
    },
    publicUrl(key) {
      return `${appUrl}/api/storage/public/${key.split("/").map(encodeURIComponent).join("/")}`;
    },
  };
}
