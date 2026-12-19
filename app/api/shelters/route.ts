import { SHELTER_KIND } from "@/lib/catalog";
import { bad, body, num, str } from "@/lib/api-utils";
import { newId } from "@/lib/seed";
import { mutate, readDB } from "@/lib/store";
import type { Shelter, ShelterKind } from "@/lib/types";
import { currentUser } from "@/lib/auth";

export async function GET() {
  const db = await readDB();
  return Response.json({ shelters: db.shelters });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return bad("Sign in to add a warm place, so others know who listed it.", 401);
  const b = await body(req);
  const kind = str(b.kind) as ShelterKind;
  const name = str(b.name, 80);
  const lat = num(b.lat), lng = num(b.lng);
  if (!name) return bad("Give the place a name.");
  if (!(kind in SHELTER_KIND)) return bad("Choose what kind of place this is.");
  if (lat === null || lng === null) return bad("Set the location on the map.");
  const capacity = Math.max(1, Math.round(num(b.capacity) ?? 20));
  const shelter: Shelter = {
    id: newId(), name, kind, lat, lng,
    address: str(b.address, 120), hours: str(b.hours, 60) || "Hours not given",
    capacity, occupancy: 0, status: "open",
    amenities: (Array.isArray(b.amenities) ? b.amenities : []).map((a) => str(a, 30)).filter(Boolean).slice(0, 8),
    petsAllowed: Boolean(b.petsAllowed), phone: str(b.phone, 30) || undefined,
    updatedAt: new Date().toISOString(),
    source: user.role === "responder" || user.role === "dispatcher" ? "agency" : "demo",
    org: user.agency ?? user.name,
    capacityKnown: true,
  };
  await mutate((db) => { db.shelters.push(shelter); });
  return Response.json({ shelter }, { status: 201 });
}
