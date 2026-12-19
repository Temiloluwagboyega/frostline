import type { Place, Shelter } from "@/lib/types";

export interface Asset {
  id: string;
  name: string;
  kind: "shelter" | "hospital" | "fire_station";
  detail: string;
  lat: number;
  lng: number;
}

export const ASSET_KIND_LABEL: Record<Asset["kind"], string> = {
  shelter: "Warm place",
  hospital: "Hospital",
  fire_station: "Fire station",
};

export function toAssets(shelters: Shelter[] = [], places: Place[] = []): Asset[] {
  const out: Asset[] = shelters.map((s) => ({
    id: `shelter:${s.id}`,
    name: s.name,
    kind: "shelter",
    detail: s.status === "closed" ? "Closed" : `${s.capacity - s.occupancy} of ${s.capacity} spaces free`,
    lat: s.lat,
    lng: s.lng,
  }));
  for (const p of places) {
    if (p.kind !== "hospital" && p.kind !== "fire_station") continue;
    out.push({ id: `osm:${p.id}`, name: p.name, kind: p.kind, detail: ASSET_KIND_LABEL[p.kind], lat: p.lat, lng: p.lng });
  }
  return out;
}
