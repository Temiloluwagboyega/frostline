import type { NextRequest } from "next/server";
import type { Place } from "@/lib/types";
import { DEMO_CENTER } from "@/lib/catalog";
import { distanceKm } from "@/lib/cold";
import snapshot from "@/lib/osm-buffalo.json";

const cache = new Map<string, { at: number; places: Place[] }>();
const UA = "Frostline/1.0 (winter emergency hackathon project)";

/** Real hospitals, fire stations, police, pharmacies and fuel near a point, from OpenStreetMap. */
export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Response.json({ error: "Pass lat and lng." }, { status: 400 });
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return Response.json({ places: hit.places });

  const r = 7000;
  const q = `[out:json][timeout:20];(
    nwr["amenity"="hospital"](around:${r},${lat},${lng});
    nwr["amenity"="fire_station"](around:${r},${lat},${lng});
    nwr["amenity"="police"](around:${r},${lat},${lng});
    nwr["amenity"="pharmacy"](around:${r},${lat},${lng});
    nwr["amenity"="fuel"](around:${Math.round(r / 2)},${lat},${lng});
    nwr["social_facility"="shelter"](around:${r},${lat},${lng});
  );out center 250;`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];
  // Demo city: answer instantly from a bundled snapshot of real OSM data.
  if (distanceKm({ lat, lng }, DEMO_CENTER) < 5) return Response.json({ places: snapshot.places as Place[] });
  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
        body: "data=" + encodeURIComponent(q),
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      type El = { id: number; type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
      const places: Place[] = (json.elements as El[])
        .map((e) => {
          const t = e.tags ?? {};
          const kind: Place["kind"] | null =
            t.amenity === "hospital" ? "hospital"
            : t.amenity === "fire_station" ? "fire_station"
            : t.amenity === "police" ? "police"
            : t.amenity === "pharmacy" ? "pharmacy"
            : t.amenity === "fuel" ? "fuel"
            : t.social_facility === "shelter" ? "shelter" : null;
          const plat = e.lat ?? e.center?.lat;
          const plng = e.lon ?? e.center?.lon;
          if (!kind || plat == null || plng == null) return null;
          return { id: `${e.type}/${e.id}`, name: t.name ?? defaultName(kind), kind, lat: plat, lng: plng };
        })
        .filter((p): p is Place => p !== null);
      cache.set(key, { at: Date.now(), places });
      return Response.json({ places });
    } catch {
      /* try the next mirror */
    }
  }
  return Response.json({ places: [], error: "OpenStreetMap is busy. Try again in a minute." });
}

function defaultName(k: Place["kind"]) {
  return { hospital: "Hospital", fire_station: "Fire station", police: "Police", pharmacy: "Pharmacy", fuel: "Fuel station", shelter: "Shelter" }[k];
}
