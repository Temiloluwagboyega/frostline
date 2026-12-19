import { checkPassword, startSession, toPublic } from "@/lib/auth";
import { bad, body, str } from "@/lib/api-utils";
import { readDB } from "@/lib/store";

export async function POST(req: Request) {
  const b = await body(req);
  const email = str(b.email, 120).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  if (!email || !password) return bad("Enter your email and password.");
  const db = await readDB();
  const user = db.users.find((u) => u.email === email);
  if (!user || !checkPassword(user, password)) return bad("That email and password don't match an account.", 401);
  await startSession(user.id);
  return Response.json({ user: toPublic(user) });
}
