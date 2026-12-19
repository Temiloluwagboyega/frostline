import type { NextRequest } from "next/server";
import type { Shelter } from "@/lib/types";
import { DEMO_CENTER } from "@/lib/catalog";
import { distanceKm } from "@/lib/cold";
import snapshot from "@/lib/osm-buffalo.json";

/**
 * Real shelters near a point, from two public sources:
 *  - FEMA National Shelter System: shelters opened for a disaster anywhere in the
 *    US, with who runs them and how many people are inside, updated live.
 *  - OpenStreetMap: permanent emergency and homeless shelters worldwide.
 * Both are read-only in Frostline. Nothing here is made up.
 */

const UA = "Frostline/1.0 (winter emergency hackathon project)";
const FEMA = "https://gis.fema.gov/arcgis/rest/services/NSS/OpenShelters/FeatureServer/0/query";
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const cache = new Map<string, { at: number; body: LiveResult }>();

type LiveResult = { shelters: Shelter[]; sources: { fema: "ok" | "unavailable"; osm: "ok" | "snapshot" | "unavailable" }; checkedAt: string };

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Response.json({ error: "Pass lat and lng." }, { status: 400 });
  const key = `${lat.toFixed(1)},${lng.toFixed(1)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60_000) return Response.json(hit.body);

  const [fema, osm] = await Promise.all([femaShelters(lat, lng), osmShelters(lat, lng)]);
  const body: LiveResult = {
    shelters: [...(fema ?? []), ...osm.list],
    sources: { fema: fema ? "ok" : "unavailable", osm: osm.state },
    checkedAt: new Date().toISOString(),
  };
  // Don't cache a total failure, so the next visitor retries.
  if (fema || osm.state !== "unavailable") cache.set(key, { at: Date.now(), body });
  return Response.json(body);
}

async function femaShelters(lat: number, lng: number): Promise<Shelter[] | null> {
  const params = new URLSearchParams({
    where: "shelter_status='OPEN'",
    geometry: `${lng},${lat}`,
    geometryType: "esriGeometryPoint",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    distance: "150",
    units: "esriSRUnit_StatuteMile",
    outFields: "shelter_id,shelter_name,address,city,state,zip,evacuation_capacity,post_impact_capacity,total_population,hours_open,hours_close,org_name,ada_compliant,wheelchair_accessible,pet_accommodations_code",
    outSR: "4326",
    returnGeometry: "true",
    resultRecordCount: "100",
    f: "json",
  });
  try {
    const res = await fetch(`${FEMA}?${params}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000), next: { revalidate: 600 } });
    if (!res.ok) return null;
    const json = (await res.json()) as { features?: { attributes: Record<string, string | number | null>; geometry?: { x: number; y: number } }[]; error?: unknown };
    if (!json.features) return null;
    return json.features
      .filter((f) => f.geometry)
      .map((f) => {
        const a = f.attributes;
        const cap = Number(a.post_impact_capacity ?? a.evacuation_capacity ?? 0) || 0;
        const pop = Number(a.total_population ?? 0) || 0;
        const accessible = a.ada_compliant === "YES" || a.wheelchair_accessible === "YES";
        const pets = typeof a.pet_accommodations_code === "string" && /PET|SERVICE/i.test(a.pet_accommodations_code) && !/NO/i.test(a.pet_accommodations_code);
        const hours = a.hours_open && a.hours_close ? `${a.hours_open} – ${a.hours_close}` : "Open now (official)";
        return {
          id: `fema-${a.shelter_id}`,
          name: titleCase(String(a.shelter_name ?? "Emergency shelter")),
          kind: "overnight",
          lat: f.geometry!.y,
          lng: f.geometry!.x,
          address: [a.address, a.city, a.state].filter(Boolean).map((x) => titleCase(String(x))).join(", ").replace(/, (\w\w)$/, (m, st) => `, ${st.toUpperCase()}`),
          hours,
          capacity: cap || Math.max(pop, 1),
          occupancy: pop,
          status: cap && pop >= cap ? "full" : "open",
          amenities: [accessible && "Accessible"].filter(Boolean) as string[],
          petsAllowed: pets,
          updatedAt: new Date().toISOString(),
          source: "fema",
          org: a.org_name ? (String(a.org_name).startsWith("ARC") ? "American Red Cross" : String(a.org_name)) : undefined,
          capacityKnown: cap > 0,
          readOnly: true,
        } satisfies Shelter;
      });
  } catch {
    return null;
  }
}

async function osmShelters(lat: number, lng: number): Promise<{ list: Shelter[]; state: "ok" | "snapshot" | "unavailable" }> {
  const q = `[out:json][timeout:20];nwr["social_facility"="shelter"](around:25000,${lat},${lng});out center tags 80;`;
  for (const ep of OVERPASS) {
    try {
      const res = await fetch(ep, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
        body: "data=" + encodeURIComponent(q),
        signal: AbortSignal.timeout(9000),
        next: { revalidate: 21600 },
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { elements: { id: number; type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] };
      const list = json.elements
        .map((e) => {
          const t = e.tags ?? {};
          const plat = e.lat ?? e.center?.lat;
          const plng = e.lon ?? e.center?.lon;
          if (plat == null || plng == null || !t.name) return null;
          return osmShelter(`${e.type}/${e.id}`, t.name, plat, plng, t);
        })
        .filter((s): s is Shelter => s !== null);
      return { list, state: "ok" };
    } catch {
      /* next mirror */
    }
  }
  // OpenStreetMap's public servers are often overloaded: fall back to our saved copy for the demo city.
  if (distanceKm({ lat, lng }, DEMO_CENTER) < 30) {
    const list = (snapshot.places as { id: string; name: string; kind: string; lat: number; lng: number; tags?: Record<string, string> }[])
      .filter((p) => p.kind === "shelter")
      .map((p) => osmShelter(p.id, p.name, p.lat, p.lng, p.tags ?? {}));
    return { list, state: "snapshot" };
  }
  return { list: [], state: "unavailable" };
}

function osmShelter(id: string, name: string, lat: number, lng: number, t: Record<string, string>): Shelter {
  const forWho = t["social_facility:for"];
  const street = [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ");
  const cap = Number(t.capacity ?? t.beds) || 0;
  return {
    id: `osm-${id}`,
    name,
    kind: "overnight",
    lat,
    lng,
    address: [street, t["addr:city"]].filter(Boolean).join(", ") || "Address not listed",
    hours: t.opening_hours ? humanHours(t.opening_hours) : "Hours not listed",
    capacity: cap || 1,
    occupancy: 0,
    status: "open",
    amenities: [
      forWho && `For ${forWho.replace(/_/g, " ").replace(/;/g, ", ")}`,
      t.wheelchair === "yes" && "Accessible",
    ].filter(Boolean) as string[],
    petsAllowed: t.dog === "yes",
    phone: t.phone ?? t["contact:phone"],
    website: t.website ?? t["contact:website"],
    updatedAt: new Date().toISOString(),
    source: "osm",
    org: t.operator,
    capacityKnown: false,
    readOnly: true,
  };
}

function humanHours(h: string) {
  return h === "24/7" ? "Open 24 hours" : h.replace(/Mo/g, "Mon").replace(/Tu/g, "Tue").replace(/We/g, "Wed").replace(/Th/g, "Thu").replace(/Fr/g, "Fri").replace(/Sa/g, "Sat").replace(/Su/g, "Sun");
}

function titleCase(s: string) {
  return s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
}
