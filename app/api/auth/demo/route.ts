import { startSession, toPublic } from "@/lib/auth";
import { bad, body, str } from "@/lib/api-utils";
import { readDB } from "@/lib/store";

const DEMO: Record<string, string> = {
  dispatcher: "u-dispatch",
  ems: "u-medic12",
  fire: "u-engine4",
  utility: "u-utility3",
  volunteer: "u-jo",
  resident: "u-sam",
  host: "u-aisha",
};

/** One-click sign-in to the seeded demo accounts, so judges can try every role. */
export async function POST(req: Request) {
  const as = str((await body(req)).as);
  const id = DEMO[as];
  if (!id) return bad("Unknown demo account.");
  const db = await readDB();
  const user = db.users.find((u) => u.id === id);
  if (!user) return bad("Demo accounts are missing. Reset the demo from the console.", 404);
  await startSession(user.id);
  return Response.json({ user: toPublic(user) });
}
