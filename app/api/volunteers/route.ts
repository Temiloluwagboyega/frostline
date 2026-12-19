import { SKILLS } from "@/lib/catalog";
import { bad, body, num, str } from "@/lib/api-utils";
import { newId } from "@/lib/seed";
import { mutate, readDB } from "@/lib/store";
import type { Skill, Volunteer } from "@/lib/types";

export async function GET() {
  const db = await readDB();
  return Response.json({ volunteers: db.volunteers });
}

export async function POST(req: Request) {
  const b = await body(req);
  const name = str(b.name, 40);
  const lat = num(b.lat), lng = num(b.lng);
  const skills = (Array.isArray(b.skills) ? b.skills : []).filter((s): s is Skill => typeof s === "string" && s in SKILLS);
  if (!name) return bad("Add your first name so people know who's coming.");
  if (!skills.length) return bad("Pick at least one way you can help.");
  if (lat === null || lng === null) return bad("Share a rough location so we can match nearby requests.");
  const volunteer: Volunteer = { id: newId(), name, skills, lat, lng, available: true, tasksDone: 0, createdAt: new Date().toISOString() };
  await mutate((db) => { db.volunteers.push(volunteer); });
  return Response.json({ volunteer }, { status: 201 });
}

/** { id, available } */
export async function PATCH(req: Request) {
  const b = await body(req);
  const id = str(b.id);
  const out = await mutate((db) => {
    const v = db.volunteers.find((x) => x.id === id);
    if (!v) return null;
    if (typeof b.available === "boolean") v.available = b.available;
    if (b.completed) v.tasksDone += 1;
    return v;
  });
  if (!out) return bad("Volunteer not found.", 404);
  return Response.json({ volunteer: out });
}
