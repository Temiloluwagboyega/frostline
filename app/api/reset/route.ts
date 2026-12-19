import { currentUser } from "@/lib/auth";
import { bad } from "@/lib/api-utils";
import { resetDB } from "@/lib/store";

/** Restore the demo city to its starting state. Dispatchers only. */
export async function POST() {
  const user = await currentUser();
  if (user?.role !== "dispatcher") return bad("Only a dispatcher can reset the demo.", 403);
  const db = await resetDB();
  return Response.json({ ok: true, seededAt: db.seededAt });
}
