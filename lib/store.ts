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

const LOCK = "frostline:lock:v1";
const RELEASE = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end";

/**
 * Every server copy shares one Redis lock, so two requests landing on different
 * copies at the same moment can never overwrite each other (an SOS is never lost).
 */
async function withLock<T>(work: () => Promise<T>): Promise<T> {
  const me = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const deadline = Date.now() + 8000;
  for (let wait = 25; ; wait = Math.min(wait * 1.6, 250)) {
    const { result } = await redis(["SET", LOCK, me, "NX", "PX", "5000"]);
    if (result === "OK") break;
    if (Date.now() > deadline) throw new Error("The service is busy. Try again in a moment.");
    await new Promise((r) => setTimeout(r, wait + Math.random() * 25));
  }
  try {
    return await work();
  } finally {
    await redis(["EVAL", RELEASE, "1", LOCK, me]).catch(() => undefined);
  }
}

/** Serialise read-modify-write: in-process queue, plus a Redis lock across instances. */
export async function mutate<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const prev = g.__frostlineQueue ?? Promise.resolve();
  const step = async () => {
    const db = structuredClone(await readDB());
    const out = await fn(db);
    await writeDB(db);
    return out;
  };
  const run = prev.catch(() => undefined).then(() => (useRedis ? withLock(step) : step()));
  g.__frostlineQueue = run;
  return run;
}

/** Next request reference, from the shared data so every server copy agrees. */
export function nextRefFrom(db: DB) {
  const max = db.incidents.reduce((m, i) => Math.max(m, Number(i.ref.replace(/\D/g, "")) || 0), 4800);
  return `FL-${max + 1 + Math.floor(Math.random() * 3)}`;
}

export async function resetDB() {
  const fresh = seedDB();
  if (useRedis) await withLock(() => writeDB(fresh));
  else await writeDB(fresh);
  return fresh;
}
