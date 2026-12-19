import { HAZARD_META } from "@/lib/catalog";
import { bad, body, num, str } from "@/lib/api-utils";
import { newId } from "@/lib/seed";
import { mutate, readDB } from "@/lib/store";
import type { Hazard, HazardKind } from "@/lib/types";

export async function GET() {
  const db = await readDB();
  return Response.json({ hazards: db.hazards });
}

export async function POST(req: Request) {
  const b = await body(req);
  const kind = str(b.kind) as HazardKind;
  if (!(kind in HAZARD_META)) return bad("Choose a hazard type.");
  const lat = num(b.lat), lng = num(b.lng);
  if (lat === null || lng === null) return bad("Tap the map to place the hazard.");
  const hazard: Hazard = { id: newId(), kind, lat, lng, note: str(b.note, 200), confirmations: 1, createdAt: new Date().toISOString() };
  await mutate((db) => { db.hazards.unshift(hazard); db.hazards = db.hazards.slice(0, 200); });
  return Response.json({ hazard }, { status: 201 });
}
