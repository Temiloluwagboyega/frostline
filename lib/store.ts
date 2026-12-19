import "server-only";
import { seedDB } from "./seed";
import type { DB } from "./types";

/**
 * Tiny persistence layer.
 * - With UPSTASH_REDIS_REST_* or KV_REST_API_* (Vercel Marketplace) set, state lives in Redis
 *   so every serverless instance sees the same data.
 * - Without them it falls back to process memory (fine for local dev and demos).
 */
const KEY = "frostline:db:v1";
const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const useRedis = Boolean(url && token);

const g = globalThis as unknown as { __frostlineDB?: DB; __frostlineQueue?: Promise<unknown> };

async function redis(cmd: unknown[]) {
  const res = await fetch(url!, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis ${res.status}`);
  return (await res.json()) as { result: unknown };
}

export async function readDB(): Promise<DB> {
  if (useRedis) {
    const { result } = await redis(["GET", KEY]);
    if (typeof result === "string") {
      const db = JSON.parse(result) as DB;
      if (Array.isArray(db.users)) return db;
    }
    const fresh = seedDB();
    await redis(["SET", KEY, JSON.stringify(fresh)]);
    return fresh;
  }
  if (!g.__frostlineDB) g.__frostlineDB = seedDB();
  return g.__frostlineDB;
}

async function writeDB(db: DB) {
  if (useRedis) await redis(["SET", KEY, JSON.stringify(db)]);
  else g.__frostlineDB = db;
}

/** Serialise read-modify-write so concurrent requests on one instance don't clobber each other. */
export async function mutate<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const prev = g.__frostlineQueue ?? Promise.resolve();
  const run = prev.catch(() => undefined).then(async () => {
    const db = structuredClone(await readDB());
    const out = await fn(db);
    await writeDB(db);
    return out;
  });
  g.__frostlineQueue = run;
  return run;
}

export async function resetDB() {
  const fresh = seedDB();
  await writeDB(fresh);
  return fresh;
}
