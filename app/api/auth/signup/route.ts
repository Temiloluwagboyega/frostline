import { ACCESS_CODES, hashPassword, startSession, toPublic } from "@/lib/auth";
import { bad, body, num, str } from "@/lib/api-utils";
import { SKILLS } from "@/lib/catalog";
import { newId } from "@/lib/seed";
import { mutate } from "@/lib/store";
import type { Role, Skill, User, Volunteer } from "@/lib/types";

export async function POST(req: Request) {
  const b = await body(req);
  const name = str(b.name, 60);
  const email = str(b.email, 120).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const wanted = str(b.role) as Role;

  if (!name) return bad("Add your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Enter a valid email address.");
  if (password.length < 8) return bad("Use at least 8 characters for your password.");
  if (!["resident", "volunteer", "responder"].includes(wanted)) return bad("Choose how you'll use Frostline.");

  let role: Role = wanted;
  let agency: string | undefined;
  let service: User["service"];
  let unit: string | undefined;

  if (wanted === "responder") {
    const code = ACCESS_CODES[str(b.accessCode, 40).toUpperCase()];
    if (!code) return bad("That agency access code isn't recognised. Ask your agency administrator for one.", 403);
    role = code.role;
    agency = code.agency;
    service = code.service;
    unit = str(b.unit, 40);
    if (!unit) return bad("Add your unit or call sign, for example Medic 12.");
  }

  let skills: Skill[] = [];
  let lat: number | null = null;
  let lng: number | null = null;
  if (wanted === "volunteer") {
    skills = (Array.isArray(b.skills) ? b.skills : []).filter((s): s is Skill => typeof s === "string" && s in SKILLS);
    lat = num(b.lat);
    lng = num(b.lng);
    if (!skills.length) return bad("Pick at least one way you can help.");
    if (lat === null || lng === null) return bad("Share a rough location so we can match nearby requests.");
  }

  const now = new Date().toISOString();
  const result = await mutate((db) => {
    if (db.users.some((u) => u.email === email)) return { error: "An account with that email already exists. Sign in instead." } as const;
    const user: User = { id: newId(), email, name, role, agency, service, unit, ...hashPassword(password), createdAt: now };
    if (wanted === "volunteer") {
      const v: Volunteer = { id: newId(), userId: user.id, name, skills, lat: lat!, lng: lng!, available: true, tasksDone: 0, createdAt: now };
      db.volunteers.push(v);
      user.volunteerId = v.id;
    }
    db.users.push(user);
    return { user } as const;
  });
  if ("error" in result) return bad(result.error!, 409);
  await startSession(result.user.id);
  return Response.json({ user: toPublic(result.user) }, { status: 201 });
}
