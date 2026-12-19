"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { HeatLayer, type HeatPoint } from "./heat-layer";
import type { Asset } from "./assets";
import type { Level } from "./types";

export interface WeatherMapProps {
  center: { lat: number; lng: number };
  assets: Asset[];
  risk: Record<string, Level | undefined>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Screen position of the selected asset inside the map, for anchoring the popup card. */
  onAnchor: (p: { x: number; y: number } | null) => void;
  radarPath: string | null;
  radarHost: string;
  heat: HeatPoint[] | null;
  flyTo: { lat: number; lng: number; zoom?: number; key: number } | null;
}

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
const RISK_COLOR: Record<Level, string> = { ok: "var(--color-thaw)", watch: "var(--color-amber)", danger: "var(--color-rescue)" };

function pentagon(color: string, selected: boolean, kind: Asset["kind"]) {
  const s = selected ? 34 : 26;
  const glyph =
    kind === "hospital"
      ? `<path d="M12 8v8M8 12h8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`
      : kind === "fire_station"
        ? `<path d="M12 7c2 2.5 3.5 4 3.5 6.2A3.5 3.5 0 0 1 8.5 13.2C8.5 11 10 10 12 7z" fill="#fff"/>`
        : `<path d="M7.5 12.5 12 9l4.5 3.5M9 12v4h6v-4" stroke="#fff" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`;
  return L.divIcon({
    className: "",
    iconSize: [s, s],
    iconAnchor: [s / 2, s / 2],
    html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,.5));${selected ? "transform:scale(1.02)" : ""}">
      <path d="M12 1.8 22.2 9.2 18.3 21.2H5.7L1.8 9.2Z" fill="${color}" stroke="${selected ? "#fff" : "rgba(8,18,30,.85)"}" stroke-width="${selected ? 2 : 1.4}" stroke-linejoin="round"/>
      ${glyph}</svg>`,
  });
}

export default function WeatherMap(props: WeatherMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const assetLayer = useRef<L.LayerGroup | null>(null);
  const radar = useRef<L.TileLayer | null>(null);
  const heat = useRef<HeatLayer | null>(null);
  const cbs = useRef(props);
  useEffect(() => {
    cbs.current = props;
  });

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, worldCopyJump: true }).setView(
      [props.center.lat, props.center.lng],
      11,
    );
    L.control.zoom({ position: "topright" }).addTo(m);
    L.tileLayer(`${ESRI}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`, {
      maxZoom: 19,
      maxNativeZoom: 16,
      attribution: "Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors",
    }).addTo(m);
    L.tileLayer(`${ESRI}/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, {
      maxZoom: 19,
      maxNativeZoom: 16,
      pane: "overlayPane",
      zIndex: 10,
    }).addTo(m);
    assetLayer.current = L.layerGroup().addTo(m);
    m.on("click", () => cbs.current.onSelect(null));
    const report = () => {
      const s = cbs.current.assets.find((a) => a.id === cbs.current.selectedId);
      if (!s) return cbs.current.onAnchor(null);
      const p = m.latLngToContainerPoint([s.lat, s.lng]);
      cbs.current.onAnchor({ x: p.x, y: p.y });
    };
    m.on("move zoom resize", report);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
      // Layers belonged to the removed map; let the effects rebuild them.
      heat.current = null;
      radar.current = null;
      assetLayer.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Assets
  useEffect(() => {
    const g = assetLayer.current;
    const m = map.current;
    if (!g || !m) return;
    g.clearLayers();
    for (const a of props.assets) {
      const level = props.risk[a.id];
      const color = level ? RISK_COLOR[level] : "var(--color-slate)";
      const mk = L.marker([a.lat, a.lng], {
        icon: pentagon(color, a.id === props.selectedId, a.kind),
        title: a.name,
        keyboard: true,
        zIndexOffset: a.id === props.selectedId ? 2000 : level === "danger" ? 800 : 400,
      });
      mk.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        cbs.current.onSelect(a.id);
      });
      mk.on("keypress", (e) => {
        const k = (e as unknown as { originalEvent: KeyboardEvent }).originalEvent.key;
        if (k === "Enter" || k === " ") cbs.current.onSelect(a.id);
      });
      g.addLayer(mk);
    }
    const s = props.assets.find((a) => a.id === props.selectedId);
    if (s) {
      const p = m.latLngToContainerPoint([s.lat, s.lng]);
      props.onAnchor({ x: p.x, y: p.y });
    } else props.onAnchor(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.assets, props.risk, props.selectedId]);

  // Radar (crossfade between frames so playback doesn't flicker)
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!props.radarPath) {
      radar.current?.remove();
      radar.current = null;
      return;
    }
    const next = L.tileLayer(`${props.radarHost}${props.radarPath}/256/{z}/{x}/{y}/2/1_1.png`, {
      opacity: 0,
      maxNativeZoom: 7,
      maxZoom: 19,
      zIndex: 5,
      attribution: "Radar &copy; RainViewer",
    }).addTo(m);
    const prev = radar.current;
    radar.current = next;
    const show = () => {
      next.setOpacity(0.75);
      prev?.remove();
    };
    next.once("load", show);
    const t = setTimeout(show, 900);
    return () => clearTimeout(t);
  }, [props.radarPath, props.radarHost]);

  // Incident heat
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!props.heat) {
      heat.current?.remove();
      heat.current = null;
      return;
    }
    if (!heat.current) heat.current = new HeatLayer().addTo(m);
    heat.current.setPoints(props.heat);
  }, [props.heat]);

  useEffect(() => {
    if (props.flyTo && map.current) map.current.flyTo([props.flyTo.lat, props.flyTo.lng], props.flyTo.zoom ?? 13, { duration: 0.7 });
  }, [props.flyTo?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className="h-full w-full" />;
}
