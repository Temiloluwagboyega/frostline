import { ICON_SVG, type IconName } from "./map-icon-svg";
import type { HazardKind, IncidentType, Place, ShelterKind } from "./types";

/**
 * One visual language for the map:
 *  - Help requests: teardrop pins in the urgency colour, with what's wrong drawn inside.
 *  - Warm places: rounded tiles, green open / amber full / grey closed.
 *  - Services (hospitals, fire, police...): small white rings, quiet reference marks.
 *  - Road hazards: triangular road-sign shapes.
 *  - Volunteers: small purple badges.
 */

export const INCIDENT_ICON: Record<IncidentType, IconName> = {
  medical_cold: "thermometer-snowflake",
  co_alarm: "alarm-smoke",
  stranded_vehicle: "car-front",
  no_heat: "heater",
  power_outage: "zap-off",
  fall_injury: "bandage",
  shelter_needed: "bed",
  road_blocked: "construction",
  flooding: "waves-horizontal",
  wellness_check: "heart-pulse",
  supplies: "package",
  other: "circle-question-mark",
};

export const SHELTER_ICON: Record<ShelterKind, IconName> = {
  warming: "flame",
  overnight: "bed-double",
  charging: "battery-charging",
  medical: "cross",
};

export const PLACE_STYLE: Record<Place["kind"], { color: string; icon: IconName; label: string }> = {
  hospital: { color: "#d23b52", icon: "hospital", label: "Hospital" },
  fire_station: { color: "#c2410c", icon: "fire-extinguisher", label: "Fire station" },
  police: { color: "#1e40af", icon: "shield", label: "Police" },
  pharmacy: { color: "#0f766e", icon: "pill", label: "Pharmacy" },
  fuel: { color: "#57534e", icon: "fuel", label: "Fuel" },
  shelter: { color: "#1f9d6e", icon: "tent", label: "Shelter" },
};

export const HAZARD_ICON: Record<HazardKind, IconName> = {
  ice: "snowflake",
  closed: "construction",
  drift: "wind",
  downed_line: "zap",
  crash: "car",
  plowed: "shovel",
  flooding: "waves-horizontal",
};

export function svg(name: IconName, size: number, color = "#fff", stroke = 2.25) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_SVG[name]}</svg>`;
}

/** Dark ink on pale fills, white on strong ones. */
function onColor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#0c1f31" : "#fff";
}

export function requestPin(o: { type: IncidentType; color: string; score: number; selected: boolean; critical: boolean; muted: boolean }) {
  const w = o.selected ? 40 : o.critical ? 36 : 32;
  const h = Math.round(w * 1.25);
  const icon = svg(INCIDENT_ICON[o.type], Math.round(w * 0.5), "#fff", 2.4);
  return {
    html: `<div class="fl-drop${o.critical && !o.muted ? " critical" : ""}${o.selected ? " selected" : ""}" style="--c:${o.color};--w:${w}px">
      <svg class="fl-drop-shape" width="${w}" height="${h}" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 39c-1.2-5.6-4.4-9-8.2-12.6A14 14 0 1 1 24.2 26.4C20.4 30 17.2 33.4 16 39Z" fill="${o.color}" stroke="#fff" stroke-width="2.2"/></svg>
      <span class="fl-drop-icon">${icon}</span>
      ${o.muted ? "" : `<span class="fl-drop-score" style="color:${o.color}">${o.score}</span>`}
    </div>`,
    size: [w, h] as [number, number],
    anchor: [w / 2, h - 1] as [number, number],
  };
}

export function shelterTile(o: { kind: ShelterKind; color: string; official: boolean; size?: number }) {
  const s = o.size ?? 30;
  return {
    html: `<div class="fl-tile" style="width:${s}px;height:${s}px;background:${o.color}">${svg(SHELTER_ICON[o.kind], Math.round(s * 0.56), "#fff", 2.3)}${
      o.official ? `<span class="fl-tile-badge">${svg("badge-check", 12, "#2b79b8", 2.6)}</span>` : ""
    }</div>`,
    size: s,
  };
}

export function serviceDot(kind: Place["kind"]) {
  const st = PLACE_STYLE[kind];
  return `<div class="fl-svc" style="border-color:${st.color}">${svg(st.icon, 13, st.color, 2.4)}</div>`;
}

export function hazardSign(kind: HazardKind, color: string) {
  const fg = onColor(color);
  return `<div class="fl-sign"><svg width="30" height="27" viewBox="0 0 30 27" aria-hidden="true"><path d="M13.3 2.2a2 2 0 0 1 3.4 0l11.6 20.6A2 2 0 0 1 26.6 26H3.4a2 2 0 0 1-1.7-3.2Z" fill="${color}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg><span class="fl-sign-icon">${svg(HAZARD_ICON[kind], 12, fg, 2.6)}</span></div>`;
}

export function volunteerBadge(available: boolean, host: boolean) {
  return `<div class="fl-vol${available ? "" : " busy"}">${svg(host ? "house-heart" : "hand-heart", 12, "#fff", 2.4)}</div>`;
}
