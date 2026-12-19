import "server-only";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { readDB } from "./store";
import type { PublicUser, Role, Service, User } from "./types";

const COOKIE = "fl_session";
const MAX_AGE = 60 * 60 * 24 * 14; // 14 days
const SECRET = process.env.AUTH_SECRET || "frostline-dev-secret-change-me";

export { hashPassword } from "./password";

export function checkPassword(user: User, password: string) {
  const a = Buffer.from(scryptSync(password, user.salt, 32).toString("hex"));
  const b = Buffer.from(user.passwordHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

function sign(value: string) {
  return createHmac("sha256", SECRET).update(value).digest("base64url");
}

export async function startSession(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const value = `${userId}.${exp}`;
  (await cookies()).set(COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  const expected = sign(`${id}.${exp}`);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  const db = await readDB();
  return db.users.find((u) => u.id === id) ?? null;
}

export function toPublic(u: User): PublicUser {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, salt, ...rest } = u;
  return rest;
}

export const isStaff = (u: User | null): boolean => !!u && (u.role === "responder" || u.role === "dispatcher");

/**
 * Agency access codes stand in for real agency verification. In production these would be
 * issued per agency by an administrator; for the hackathon demo they are listed on the sign-up page.
 */
export const ACCESS_CODES: Record<string, { role: Role; service?: Service; agency: string }> = {
  "BUFFALO-EMS": { role: "responder", service: "EMS", agency: "Buffalo EMS" },
  "BUFFALO-FIRE": { role: "responder", service: "Fire", agency: "Buffalo Fire Department" },
  "BUFFALO-POLICE": { role: "responder", service: "Police", agency: "Buffalo Police" },
  "BUFFALO-UTILITY": { role: "responder", service: "Utility", agency: "Regional power utility" },
  "BUFFALO-ROADS": { role: "responder", service: "Public works", agency: "Public works" },
  "BUFFALO-DISPATCH": { role: "dispatcher", agency: "Erie County dispatch" },
};

export const DEMO_PASSWORD = "frostline-demo";
