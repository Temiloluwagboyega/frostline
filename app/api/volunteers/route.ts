import { bad, body, str } from "@/lib/api-utils";
import { currentUser, isStaff } from "@/lib/auth";
import { mutate, readDB } from "@/lib/store";

export async function GET() {
  const [db, user] = await Promise.all([readDB(), currentUser()]);
  const staff = isStaff(user);
  // Non-staff only see roughly where volunteers are (about 1 km).
  const volunteers = db.volunteers.map((v) =>
    staff || v.userId === user?.id ? v : { ...v, lat: Math.round(v.lat * 100) / 100, lng: Math.round(v.lng * 100) / 100 },
  );
  return Response.json({ volunteers });
}

/** Volunteers sign up through /api/auth/signup with role "volunteer". */
export async function POST() {
  return bad("Create a volunteer account from the volunteer page.", 410);
}

/** { available?, completed? } for your own profile, or { id, ... } for staff. */
export async function PATCH(req: Request) {
  const b = await body(req);
  const user = await currentUser();
  if (!user) return bad("Sign in first.", 401);
  const out = await mutate((db) => {
    const v = isStaff(user) && str(b.id) ? db.volunteers.find((x) => x.id === str(b.id)) : db.volunteers.find((x) => x.userId === user.id);
    if (!v) return null;
    if (typeof b.available === "boolean") v.available = b.available;
    return v;
  });
  if (!out) return bad("Volunteer profile not found.", 404);
  return Response.json({ volunteer: out });
}
