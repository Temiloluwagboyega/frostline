import { INCIDENT_TYPES, VULNERABILITIES } from "@/lib/catalog";
import { bad, body, num, str } from "@/lib/api-utils";
import { newId } from "@/lib/seed";
import { mutate, nextRefFrom, readDB } from "@/lib/store";
import { triage } from "@/lib/triage";
import { currentUser } from "@/lib/auth";
import { forViewer } from "@/lib/visibility";
import type { Incident, IncidentType, Vulnerability, WeatherSnapshot } from "@/lib/types";

export async function GET(req: Request) {
  const [db, user] = await Promise.all([readDB(), currentUser()]);
  const tokens = (req.headers.get("x-reporter-tokens") ?? "").split(",").filter(Boolean);
  const incidents = [...db.incidents]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((i) => forViewer(i, user, i.reporterToken && tokens.includes(i.reporterToken) ? i.reporterToken : null));
  return Response.json({ incidents, serverTime: new Date().toISOString() });
}

export async function POST(req: Request) {
  const b = await body(req);
  const type = str(b.type) as IncidentType;
  if (!(type in INCIDENT_TYPES)) return bad("Choose what kind of emergency this is.");
  const lat = num(b.lat);
  const lng = num(b.lng);
  if (lat === null || lng === null) return bad("A location is needed so help can find you.");

  const vulnerable = (Array.isArray(b.vulnerable) ? b.vulnerable : []).filter(
    (v): v is Vulnerability => typeof v === "string" && v in VULNERABILITIES,
  );
  const people = Math.max(0, Math.min(50, Math.round(num(b.people) ?? 1)));
  const description = str(b.description, 1000);
  const outdoors = Boolean(b.outdoors);
  const hasHeat = b.hasHeat !== false;
  const w = b.weather as Partial<WeatherSnapshot> | undefined;
  const weather: WeatherSnapshot | undefined =
    w && typeof w.tempC === "number"
      ? { tempC: w.tempC, windChillC: num(w.windChillC) ?? w.tempC, windKph: num(w.windKph) ?? 0, snowfallCm: num(w.snowfallCm) ?? 0 }
      : undefined;

  const t = triage({ type, description, people, vulnerable, outdoors, hasHeat, weather });
  const user = await currentUser();
  const reporterToken = newId() + newId() + newId();
  const now = new Date().toISOString();
  const incident: Incident = {
    id: newId(),
    ref: "",
    type,
    description,
    lat,
    lng,
    address: str(b.address, 160) || undefined,
    people,
    vulnerable,
    outdoors,
    hasHeat,
    name: str(b.name, 60) || user?.name || undefined,
    reporterToken,
    reporterUserId: user?.id,
    phone: str(b.phone, 30) || undefined,
    volunteerOk: b.volunteerOk !== false && INCIDENT_TYPES[type].volunteerFriendly,
    priority: t.priority,
    score: t.score,
    reasons: t.reasons,
    status: "reported",
    weather,
    timeline: [{ at: str(b.queuedAt, 40) || now, status: "reported", note: b.queuedAt ? "Saved offline and sent when signal returned" : "Request received and triaged", by: "Frostline" }],
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  await mutate((db) => {
    incident.ref = nextRefFrom(db);
    db.incidents.unshift(incident);
    db.incidents = db.incidents.slice(0, 300);
  });
  // The token is returned once, to the reporter's device only.
  return Response.json({ incident: { ...incident }, reporterToken }, { status: 201 });
}
