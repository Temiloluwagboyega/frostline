"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { HAZARD_META, INCIDENT_TYPES, PRIORITY_META, SHELTER_KIND } from "@/lib/catalog";
import type { Hazard, Incident, Place, Shelter, Volunteer } from "@/lib/types";
import { PLACE_STYLE, hazardSign, requestPin, serviceDot, shelterTile, volunteerBadge } from "@/lib/map-markers";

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

function pinIcon(html: string, size: number, cls = "") {
  return L.divIcon({ html, className: cls, iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2] });
}

const STATUS_WORD: Record<string, string> = { reported: "Waiting for help", assigned: "Help assigned", en_route: "Help on the way", on_scene: "Help on scene", resolved: "Resolved" };

export default function LeafletMap(props: LeafletMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const groups = useRef<Record<string, L.LayerGroup>>({});
  const base = useRef<L.TileLayer | null>(null);
  const labels = useRef<L.TileLayer | null>(null);
  const radar = useRef<L.TileLayer | null>(null);
  const pickMarker = useRef<L.Marker | null>(null);
  const meMarker = useRef<L.Marker | null>(null);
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
    // Shrink reference marks when zoomed out so they don't crowd the requests.
    const zoomClass = () => m.getContainer().classList.toggle("fl-zoomed-out", m.getZoom() < 13);
    m.on("zoomend", zoomClass);
    zoomClass();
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
      const pin = requestPin({ type: i.type, color, score: i.score, selected: i.id === props.selectedId, critical: i.priority === "critical", muted: resolved });
      const mk = L.marker([i.lat, i.lng], {
        icon: L.divIcon({ html: pin.html, className: "", iconSize: pin.size, iconAnchor: pin.anchor, popupAnchor: [0, -pin.size[1]] }),
        zIndexOffset: i.id === props.selectedId ? 2000 : i.priority === "critical" ? 1000 : 500,
        keyboard: true,
        title: INCIDENT_TYPES[i.type].label,
        riseOnHover: true,
      }).bindTooltip(
        `<b>${esc(INCIDENT_TYPES[i.type].label)}</b><br><span style="color:${color};font-weight:700">${resolved ? "Resolved" : `${PRIORITY_META[i.priority].label} · score ${i.score}`}</span> · ${STATUS_WORD[i.status] ?? ""}`,
        { direction: "top", offset: [0, -pin.size[1] + 4] },
      );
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
      const html = hazardSign(h.kind, meta.color);
      const actions = cbs.current.onHazardAction
        ? `<div style="display:flex;gap:6px;margin-top:8px"><button data-hz="${h.id}" data-act="confirm" style="font-weight:700;padding:4px 10px;border-radius:999px;background:#0c1f31;color:#fff">Still there</button><button data-hz="${h.id}" data-act="clear" style="font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid #c9d6e2">Cleared</button></div>`
        : "";
      g.addLayer(
        L.marker([h.lat, h.lng], { icon: L.divIcon({ html, className: "", iconSize: [30, 27], iconAnchor: [15, 26], popupAnchor: [0, -24] }), title: meta.label, riseOnHover: true }).bindTooltip(meta.label, { direction: "top", offset: [0, -24] }).bindPopup(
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
      const tile = shelterTile({ kind: s.kind, color, official: s.source === "fema" || s.source === "agency" });
      const capKnown = s.capacityKnown !== false;
      const srcLabel = { demo: "Demo listing", agency: "Listed by responders", fema: "FEMA live", osm: "OpenStreetMap" }[s.source ?? "demo"];
      const capHtml = capKnown
        ? `<div style="margin-top:6px;height:6px;border-radius:6px;background:#e2ecf3;overflow:hidden"><div style="height:100%;width:${pct}%;background:${color}"></div></div>
        <div style="font-size:12px;margin-top:4px">${s.status === "closed" ? "Closed now" : `${s.capacity - s.occupancy} of ${s.capacity} spaces free`}</div>`
        : `<div style="font-size:12px;margin-top:6px">Capacity not published. Call ahead.</div>`;
      const mk = L.marker([s.lat, s.lng], { icon: pinIcon(tile.html, tile.size), zIndexOffset: 300, title: s.name, riseOnHover: true })
        .bindTooltip(`<b>${esc(s.name)}</b><br>${SHELTER_KIND[s.kind].label} · ${s.status === "closed" ? "closed" : s.status === "full" ? "full" : capKnown ? `${s.capacity - s.occupancy} spaces free` : "call ahead"}`, { direction: "top", offset: [0, -14] })
        .bindPopup(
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
      g.addLayer(
        L.marker([p.lat, p.lng], { icon: pinIcon(serviceDot(p.kind), 22), zIndexOffset: 0, title: `${p.name}, ${st.label}`, riseOnHover: true }).bindTooltip(
          `<b>${esc(p.name)}</b><br>${st.label}`,
          { direction: "top", offset: [0, -10] },
        ),
      );
    }
  }, [props.places]);

  // Volunteers.
  useEffect(() => {
    const g = groups.current.volunteers;
    if (!g) return;
    g.clearLayers();
    for (const v of props.volunteers ?? []) {
      g.addLayer(
        L.marker([v.lat, v.lng], { icon: pinIcon(volunteerBadge(v.available, !!v.host?.active), 22), title: v.name }).bindTooltip(
          `<b>${esc(v.name)}</b><br>Volunteer${v.host?.active ? `, hosting ${v.host.bedsFree}/${v.host.beds} beds` : ""}${v.available ? "" : " (busy)"}`,
          { direction: "top", offset: [0, -10] },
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
    if (props.me) meMarker.current = L.marker([props.me.lat, props.me.lng], { icon: pinIcon('<div class="fl-me"></div>', 18), zIndexOffset: 1500 }).addTo(m).bindTooltip("You are here");
  }, [props.me?.lat, props.me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className={props.className ?? "h-full w-full"} />;
}
