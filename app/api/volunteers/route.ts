import { bad, body, str } from "@/lib/api-utils";
import { currentUser, isStaff } from "@/lib/auth";
import { mutate, readDB } from "@/lib/store";

export async function GET() {
  const [db, user] = await Promise.all([readDB(), currentUser()]);
  const staff = isStaff(user);
  // Non-staff only see roughly where volunteers are (about 1 km).
  // Host homes are private: only responders, dispatchers and the host see them.
  const volunteers = db.volunteers.map((v) =>
    staff || (!!user && !!v.userId && v.userId === user.id) ? v : { ...v, host: undefined, lat: Math.round(v.lat * 100) / 100, lng: Math.round(v.lng * 100) / 100 },
  );
  return Response.json({ volunteers });
}

/** Volunteers sign up through /api/auth/signup with role "volunteer". */
export async function POST() {
  return bad("Create a volunteer account from the volunteer page.", 410);
}

/** { available?, host? } for your own profile, or { id, available? } for staff. host: null removes the offer. */
export async function PATCH(req: Request) {
  const b = await body(req);
  const user = await currentUser();
  if (!user) return bad("Sign in first.", 401);
  const out = await mutate((db) => {
    const v = isStaff(user) && str(b.id) ? db.volunteers.find((x) => x.id === str(b.id)) : db.volunteers.find((x) => x.userId === user.id);
    if (!v) return null;
    if (typeof b.available === "boolean") v.available = b.available;
    if ("host" in b && v.userId === user.id) {
      const h = b.host as Record<string, unknown> | null;
      if (!h) v.host = undefined;
      else {
        const beds = Math.max(1, Math.min(12, Math.round(Number(h.beds) || 1)));
        const until = ["tonight", "storm", "week"].includes(String(h.until)) ? (h.until as "tonight" | "storm" | "week") : "storm";
        const prevTaken = v.host ? v.host.beds - v.host.bedsFree : 0;
        v.host = {
          active: h.active !== false,
          address: str(h.address, 140) || v.host?.address || "",
          beds,
          bedsFree: Math.max(0, beds - prevTaken),
          petsOk: Boolean(h.petsOk),
          kidsOk: h.kidsOk !== false,
          accessible: Boolean(h.accessible),
          smokeFree: h.smokeFree !== false,
          until,
          note: str(h.note, 200) || undefined,
          updatedAt: new Date().toISOString(),
        };
        if (!v.skills.includes("spare_room")) v.skills.push("spare_room");
      }
    }
    return v;
  });
  if (!out) return bad("Volunteer profile not found.", 404);
  return Response.json({ volunteer: out });
}
