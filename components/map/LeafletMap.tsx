"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { HAZARD_META, INCIDENT_TYPES, PRIORITY_META, SHELTER_KIND } from "@/lib/catalog";
import type { Hazard, Incident, Place, Shelter, Volunteer } from "@/lib/types";

export interface MapLayers {
  incidents?: Incident[];
  hazards?: Hazard[];
  shelters?: Shelter[];
  places?: Place[];
  volunteers?: Volunteer[];
}

export interface LeafletMapProps extends MapLayers {
  center: { lat: number; lng: number };
  zoom?: number;
  dark?: boolean;
  /** RainViewer frame path, e.g. "/v2/radar/abc123". Null hides radar. */
  radarPath?: string | null;
  radarHost?: string;
  pick?: { lat: number; lng: number } | null;
  onPick?: (p: { lat: number; lng: number }) => void;
  selectedId?: string | null;
  onSelectIncident?: (id: string) => void;
  onSelectShelter?: (id: string) => void;
  me?: { lat: number; lng: number } | null;
  flyTo?: { lat: number; lng: number; zoom?: number; key: number } | null;
  className?: string;
  /** Extra popup HTML actions for hazards (confirm/clear). */
  onHazardAction?: (id: string, action: "confirm" | "clear") => void;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const PLACE_STYLE: Record<Place["kind"], { color: string; letter: string; label: string }> = {
  hospital: { color: "#d23b52", letter: "H", label: "Hospital" },
  fire_station: { color: "#c2410c", letter: "F", label: "Fire station" },
  police: { color: "#1e40af", letter: "P", label: "Police" },
  pharmacy: { color: "#0f766e", letter: "Rx", label: "Pharmacy" },
  fuel: { color: "#57534e", letter: "G", label: "Fuel" },
  shelter: { color: "#1f9d6e", letter: "S", label: "Shelter" },
};

function pinIcon(html: string, size: number, cls = "") {
  return L.divIcon({ html, className: cls, iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2] });
}

export default function LeafletMap(props: LeafletMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const groups = useRef<Record<string, L.LayerGroup>>({});
  const base = useRef<L.TileLayer | null>(null);
  const labels = useRef<L.TileLayer | null>(null);
  const radar = useRef<L.TileLayer | null>(null);
  const pickMarker = useRef<L.Marker | null>(null);
  const meMarker = useRef<L.CircleMarker | null>(null);
  const cbs = useRef(props);
  useEffect(() => {
    cbs.current = props;
  });

  // Create the map once.
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([props.center.lat, props.center.lng], props.zoom ?? 12);
    L.control.zoom({ position: "bottomright" }).addTo(m);
    m.on("click", (e) => cbs.current.onPick?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    for (const k of ["places", "shelters", "hazards", "volunteers", "incidents"]) groups.current[k] = L.layerGroup().addTo(m);
    m.getContainer().addEventListener("click", (ev) => {
      const t = (ev.target as HTMLElement).closest<HTMLElement>("[data-hz]");
      if (t) cbs.current.onHazardAction?.(t.dataset.hz!, t.dataset.act as "confirm" | "clear");
      const s = (ev.target as HTMLElement).closest<HTMLElement>("[data-open-shelter]");
      if (s) cbs.current.onSelectShelter?.(s.dataset.openShelter!);
    });
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Base tiles (light / dark): Esri canvas basemaps, free with attribution, no key needed.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    base.current?.remove();
    labels.current?.remove();
    const shade = props.dark ? "Dark" : "Light";
    const esri = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
    base.current = L.tileLayer(`${esri}/World_${shade}_Gray_Base/MapServer/tile/{z}/{y}/{x}`, {
      maxZoom: 19,
      maxNativeZoom: 16,
      attribution: "Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors",
    }).addTo(m);
    base.current.bringToBack();
    // Street names sit above the radar so they stay readable.
    labels.current = L.tileLayer(`${esri}/World_${shade}_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, {
      maxZoom: 19,
      maxNativeZoom: 16,
      pane: "overlayPane",
      zIndex: 10,
    }).addTo(m);
  }, [props.dark]);

  // Radar overlay.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!props.radarPath) {
      radar.current?.remove();
      radar.current = null;
      return;
    }
    const url = `${props.radarHost ?? "https://tilecache.rainviewer.com"}${props.radarPath}/256/{z}/{x}/{y}/2/1_1.png`;
    const next = L.tileLayer(url, { opacity: 0, maxNativeZoom: 7, maxZoom: 19, attribution: "Radar &copy; RainViewer", zIndex: 5 });
    next.addTo(m);
    const prev = radar.current;
    radar.current = next;
    next.once("load", () => {
      next.setOpacity(0.7);
      prev?.remove();
    });
    const t = setTimeout(() => { next.setOpacity(0.7); prev?.remove(); }, 1200);
    return () => clearTimeout(t);
  }, [props.radarPath, props.radarHost]);

  // Fly when asked.
  useEffect(() => {
    if (props.flyTo && map.current) map.current.flyTo([props.flyTo.lat, props.flyTo.lng], props.flyTo.zoom ?? 14, { duration: 0.8 });
  }, [props.flyTo?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Incidents.
  useEffect(() => {
    const g = groups.current.incidents;
    if (!g) return;
    g.clearLayers();
    for (const i of props.incidents ?? []) {
      if (i.status === "cancelled") continue;
      const resolved = i.status === "resolved";
      const color = resolved ? "#8aa0b3" : PRIORITY_META[i.priority].color;
      const size = i.id === props.selectedId ? 34 : i.priority === "critical" ? 28 : 24;
      const ring = i.id === props.selectedId ? "outline:3px solid var(--color-ink);outline-offset:2px;" : "";
      const html = `<div class="fl-pin ${i.priority === "critical" && !resolved ? "critical" : ""}" style="width:${size}px;height:${size}px;background:${color};${ring}">${i.score}</div>`;
      const mk = L.marker([i.lat, i.lng], { icon: pinIcon(html, size), zIndexOffset: i.priority === "critical" ? 1000 : 500, keyboard: true, title: INCIDENT_TYPES[i.type].short })
        .bindTooltip(`<b>${esc(INCIDENT_TYPES[i.type].short)}</b> · ${esc(i.ref)}`, { direction: "top", offset: [0, -12] });
      mk.on("click", () => cbs.current.onSelectIncident?.(i.id));
      g.addLayer(mk);
    }
  }, [props.incidents, props.selectedId]);

  // Hazards.
  useEffect(() => {
    const g = groups.current.hazards;
    if (!g) return;
    g.clearLayers();
    for (const h of props.hazards ?? []) {
      const meta = HAZARD_META[h.kind];
      const html = `<div class="fl-pin fl-diamond" style="width:20px;height:20px;background:${meta.color};border-color:#fff"><span style="font-size:10px">!</span></div>`;
      const actions = cbs.current.onHazardAction
        ? `<div style="display:flex;gap:6px;margin-top:8px"><button data-hz="${h.id}" data-act="confirm" style="font-weight:700;padding:4px 10px;border-radius:999px;background:#0c1f31;color:#fff">Still there</button><button data-hz="${h.id}" data-act="clear" style="font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid #c9d6e2">Cleared</button></div>`
        : "";
      g.addLayer(
        L.marker([h.lat, h.lng], { icon: pinIcon(html, 22) }).bindPopup(
          `<div><b>${meta.label}</b><div style="color:#6e8194">${esc(h.note || "No details")}</div><div style="margin-top:4px;font-size:12px">Confirmed by ${h.confirmations} ${h.confirmations === 1 ? "person" : "people"}</div>${actions}</div>`,
        ),
      );
    }
  }, [props.hazards]);

  // Shelters.
  useEffect(() => {
    const g = groups.current.shelters;
    if (!g) return;
    g.clearLayers();
    for (const s of props.shelters ?? []) {
      const pct = Math.round((s.occupancy / s.capacity) * 100);
      const color = s.status === "closed" ? "#8aa0b3" : s.status === "full" ? "#f0a92b" : "#1f9d6e";
      const html = `<div class="fl-pin fl-square" style="width:26px;height:26px;background:${color}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg></div>`;
      const capKnown = s.capacityKnown !== false;
      const srcLabel = { demo: "Demo listing", agency: "Listed by responders", fema: "FEMA live", osm: "OpenStreetMap" }[s.source ?? "demo"];
      const capHtml = capKnown
        ? `<div style="margin-top:6px;height:6px;border-radius:6px;background:#e2ecf3;overflow:hidden"><div style="height:100%;width:${pct}%;background:${color}"></div></div>
        <div style="font-size:12px;margin-top:4px">${s.status === "closed" ? "Closed now" : `${s.capacity - s.occupancy} of ${s.capacity} spaces free`}</div>`
        : `<div style="font-size:12px;margin-top:6px">Capacity not published. Call ahead.</div>`;
      const mk = L.marker([s.lat, s.lng], { icon: pinIcon(html, 26), zIndexOffset: 300 }).bindPopup(
        `<div style="min-width:190px"><b>${esc(s.name)}</b><div style="color:#6e8194">${SHELTER_KIND[s.kind].label} · ${esc(s.hours)}</div>
        <div style="font-size:11px;font-weight:700;color:${s.source === "fema" ? "#2b79b8" : s.source === "demo" || !s.source ? "#6e8194" : "#1f9d6e"};margin-top:2px">${srcLabel}${s.org ? `: ${esc(s.org)}` : ""}</div>
        ${capHtml}
        <div style="display:flex;gap:6px;margin-top:8px"><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}" style="font-weight:700;padding:4px 10px;border-radius:999px;background:#0c1f31;color:#fff;text-decoration:none">Directions</a>${s.phone ? `<a href="tel:${esc(s.phone.replace(/[^+\d]/g, ""))}" style="font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid #c9d6e2;color:#0c1f31;text-decoration:none">Call</a>` : ""}${cbs.current.onSelectShelter ? `<button data-open-shelter="${s.id}" style="font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid #c9d6e2">Details</button>` : ""}</div></div>`,
      );
      g.addLayer(mk);
    }
  }, [props.shelters]);

  // Official places from OpenStreetMap.
  useEffect(() => {
    const g = groups.current.places;
    if (!g) return;
    g.clearLayers();
    for (const p of props.places ?? []) {
      const st = PLACE_STYLE[p.kind];
      const html = `<div class="fl-pin" style="width:18px;height:18px;background:${st.color};font-size:${st.letter.length > 1 ? 7 : 9}px;border-width:1.5px">${st.letter}</div>`;
      g.addLayer(L.marker([p.lat, p.lng], { icon: pinIcon(html, 18), zIndexOffset: 0 }).bindTooltip(`${esc(p.name)} · ${st.label}`, { direction: "top" }));
    }
  }, [props.places]);

  // Volunteers.
  useEffect(() => {
    const g = groups.current.volunteers;
    if (!g) return;
    g.clearLayers();
    for (const v of props.volunteers ?? []) {
      g.addLayer(
        L.circleMarker([v.lat, v.lng], { radius: 6, color: "#fff", weight: 2, fillColor: v.available ? "#7c5cff" : "#8aa0b3", fillOpacity: 1 }).bindTooltip(
          `${esc(v.name)} · volunteer${v.available ? "" : " (busy)"}`,
        ),
      );
    }
  }, [props.volunteers]);

  // Picked location marker.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!props.pick) {
      pickMarker.current?.remove();
      pickMarker.current = null;
      return;
    }
    const html = `<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--color-rescue);border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.35)"></div>`;
    if (!pickMarker.current) {
      pickMarker.current = L.marker([props.pick.lat, props.pick.lng], {
        icon: L.divIcon({ html, className: "", iconSize: [30, 30], iconAnchor: [15, 30] }),
        draggable: true,
        zIndexOffset: 2000,
      }).addTo(m);
      pickMarker.current.on("dragend", () => {
        const ll = pickMarker.current!.getLatLng();
        cbs.current.onPick?.({ lat: ll.lat, lng: ll.lng });
      });
    } else pickMarker.current.setLatLng([props.pick.lat, props.pick.lng]);
  }, [props.pick?.lat, props.pick?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // "You are here".
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    meMarker.current?.remove();
    if (props.me) meMarker.current = L.circleMarker([props.me.lat, props.me.lng], { radius: 8, color: "#fff", weight: 3, fillColor: "#2b79b8", fillOpacity: 1 }).addTo(m).bindTooltip("You");
  }, [props.me?.lat, props.me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className={props.className ?? "h-full w-full"} />;
}
