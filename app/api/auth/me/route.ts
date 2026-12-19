import { currentUser, toPublic } from "@/lib/auth";
import { readDB } from "@/lib/store";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ user: null });
  const db = await readDB();
  const volunteer = user.volunteerId ? db.volunteers.find((v) => v.id === user.volunteerId) ?? null : null;
  return Response.json({ user: toPublic(user), volunteer });
}
