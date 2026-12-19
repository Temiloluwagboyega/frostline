import { resetDB } from "@/lib/store";

/** Restore the demo city to its starting state (used by the console's "Reset demo" button). */
export async function POST() {
  const db = await resetDB();
  return Response.json({ ok: true, seededAt: db.seededAt });
}
