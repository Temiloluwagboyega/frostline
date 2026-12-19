"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Crosshair, Layers, Pause, Play, Plus, X } from "lucide-react";
import { HAZARD_META, INCIDENT_TYPES, PRIORITY_META } from "@/lib/catalog";
import { api, timeAgo, useArea, useNow, usePoll } from "@/lib/client";
import { useRadar } from "@/lib/radar";
import type { Hazard, HazardKind, Incident, Place, Shelter, Volunteer } from "@/lib/types";
import { LiveMap } from "@/components/map";
import { PriorityBadge, Spinner, StatusPill } from "@/components/ui";
import { useAllShelters, useLiveShelters } from "@/lib/live-shelters";

type LayerKey = "incidents" | "hazards" | "shelters" | "places" | "volunteers" | "radar";

const LAYER_LABELS: Record<LayerKey, string> = {
  incidents: "Help requests",
  hazards: "Road hazards",
  shelters: "Warm places",
  places: "Hospitals, fire, police",
  volunteers: "Volunteers",
  radar: "Snow and rain radar",
};

export default function MapPage() {
  const { area, useMyLocation, locating } = useArea();
  const now = useNow(30000);
  const { data: inc } = usePoll<{ incidents: Incident[] }>("/api/incidents", 5000);
  const { data: hz, refresh: refreshHz } = usePoll<{ hazards: Hazard[] }>("/api/hazards", 10000);
  const { data: sh } = usePoll<{ shelters: Shelter[] }>("/api/shelters", 15000);
  const live = useLiveShelters(area);
  const allShelters = useAllShelters(sh?.shelters, live.shelters);
  const { data: vol } = usePoll<{ volunteers: Volunteer[] }>("/api/volunteers", 15000);
  const { data: pl } = usePoll<{ places: Place[] }>(`/api/places?lat=${area.lat.toFixed(2)}&lng=${area.lng.toFixed(2)}`, 0);

  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({ incidents: true, hazards: true, shelters: true, places: false, volunteers: false, radar: true });
  const [showLayers, setShowLayers] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const fly = { lat: area.lat, lng: area.lng, zoom: 12, key: area.lat * 1000 + area.lng };

  // Radar playback
  const radar = useRadar(layers.radar);
  const [chosenFrame, setFrame] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const latestPast = radar.frames.filter((f) => f.kind === "past").length - 1;
  const frame = chosenFrame === -1 ? latestPast : chosenFrame;
  useEffect(() => {
    if (!playing || !radar.frames.length) return;
    const t = setInterval(() => setFrame((f) => ((f === -1 ? latestPast : f) + 1) % radar.frames.length), 700);
    return () => clearInterval(t);
  }, [playing, radar.frames.length, latestPast]);
  const current = radar.frames[frame];

  // Hazard reporting
  const [reporting, setReporting] = useState(false);
  const [pick, setPick] = useState<{ lat: number; lng: number } | null>(null);
  const [kind, setKind] = useState<HazardKind>("ice");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);


  const incidents = useMemo(() => (inc?.incidents ?? []).filter((i) => i.status !== "cancelled"), [inc]);
  const sel = incidents.find((i) => i.id === selected);
  const openCount = incidents.filter((i) => i.status !== "resolved").length;
  const critical = incidents.filter((i) => i.status !== "resolved" && i.priority === "critical").length;

  const submitHazard = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      await api("/api/hazards", "POST", { kind, note, ...pick });
      setReporting(false);
      setPick(null);
      setNote("");
      setMsg(`${HAZARD_META[kind].label} added to the map. Thanks for warning others.`);
      setTimeout(() => setMsg(null), 5000);
      refreshHz();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const hazardAction = async (id: string, action: "confirm" | "clear") => {
    await api(`/api/hazards/${id}`, "POST", { action }).catch(() => {});
    refreshHz();
  };

  return (
    <div className="relative h-[calc(100dvh-56px)] w-full pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
      <div className="relative h-full w-full">
        <LiveMap
          center={area}
          zoom={12}
          incidents={layers.incidents ? incidents : []}
          hazards={layers.hazards ? hz?.hazards : []}
          shelters={layers.shelters ? allShelters : []}
          places={layers.places ? (pl?.places ?? []).filter((p) => p.kind !== "shelter") : []}
          volunteers={layers.volunteers ? vol?.volunteers : []}
          radarPath={layers.radar ? current?.path ?? null : null}
          radarHost={radar.host}
          selectedId={selected}
          onSelectIncident={(id) => setSelected(id)}
          onPick={reporting ? setPick : undefined}
          pick={reporting ? pick : null}
          flyTo={fly}
          onHazardAction={hazardAction}
          me={area.mode === "mine" ? area : null}
        />

        {/* Summary + controls */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-[1000] flex flex-wrap items-start gap-2">
          <div className="pointer-events-auto rounded-[var(--radius-panel)] bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
            <p className="display text-2xl leading-none">{openCount} open</p>
            <p className="mt-1 text-sm text-slate">
              {critical > 0 ? <span className="font-semibold text-rescue-dark">{critical} critical</span> : "None critical"} · {(hz?.hazards ?? []).length} hazards ·{" "}
              {allShelters.filter((s) => s.status === "open").length} warm places open
            </p>
          </div>
          <div className="pointer-events-auto ml-auto flex gap-2">
            <button onClick={useMyLocation} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-lg" aria-label="Centre on my location">
              {locating ? <Spinner /> : <Crosshair className="h-5 w-5" />}
            </button>
            <button
              onClick={() => setShowLayers((s) => !s)}
              aria-expanded={showLayers}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 font-semibold shadow-lg"
            >
              <Layers className="h-5 w-5" /> Layers
            </button>
            <button
              onClick={() => { setReporting(true); setSelected(null); setPick(null); }}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-4 font-semibold text-white shadow-lg"
            >
              <Plus className="h-5 w-5" /> Report hazard
            </button>
          </div>
        </div>

        {showLayers && (
          <div className="absolute right-3 top-16 z-[1000] w-64 rounded-[var(--radius-panel)] bg-white p-3 shadow-xl">
            <p className="mb-2 font-bold">Show on map</p>
            {(Object.keys(LAYER_LABELS) as LayerKey[]).map((k) => (
              <label key={k} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-snow">
                <input type="checkbox" checked={layers[k]} onChange={() => setLayers({ ...layers, [k]: !layers[k] })} className="h-4 w-4 accent-[var(--color-ink)]" />
                <span className="text-sm font-semibold">{LAYER_LABELS[k]}</span>
              </label>
            ))}
            <div className="mt-2 border-t border-frost pt-2 text-xs text-slate">
              <Legend />
            </div>
          </div>
        )}

        {msg && (
          <div role="status" className="absolute left-1/2 top-24 z-[1000] -translate-x-1/2 rounded-full bg-thaw px-4 py-2 text-sm font-semibold text-white shadow-lg">
            {msg}
          </div>
        )}

        {/* Selected incident (public view: no names or phone numbers) */}
        {sel && !reporting && (
          <div className="absolute bottom-28 left-3 right-3 z-[1000] rounded-[var(--radius-panel)] bg-white p-4 shadow-xl md:bottom-28 md:left-auto md:right-3 md:w-96">
            <button onClick={() => setSelected(null)} className="absolute right-3 top-3 text-slate" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge priority={sel.priority} score={sel.score} />
              <StatusPill status={sel.status} />
            </div>
            <p className="mt-2 text-lg font-bold">{INCIDENT_TYPES[sel.type].short}</p>
            <p className="text-sm text-slate">
              {sel.address ?? "Location on map"} · {timeAgo(sel.createdAt, now)} · {sel.people} {sel.people === 1 ? "person" : "people"}
            </p>
            {sel.assignee && <p className="mt-2 text-sm"><b>{sel.assignee.name}</b> is on it.</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {sel.volunteerOk && !sel.assignee && sel.priority !== "critical" && (
                <Link href="/volunteer" className="rounded-full bg-ink px-3 py-1.5 font-semibold text-white">I can help</Link>
              )}
              <Link href="/console" className="rounded-full border border-frost px-3 py-1.5 font-semibold">Open in console</Link>
            </div>
          </div>
        )}

        {/* Hazard reporting sheet */}
        {reporting && (
          <div className="absolute bottom-28 left-3 right-3 z-[1000] rounded-[var(--radius-panel)] bg-white p-4 shadow-xl md:bottom-28 md:left-auto md:right-3 md:w-96">
            <div className="flex items-center justify-between">
              <p className="font-bold">Report a road hazard</p>
              <button onClick={() => { setReporting(false); setPick(null); }} aria-label="Cancel" className="text-slate"><X className="h-5 w-5" /></button>
            </div>
            <p className="mt-1 text-sm text-slate">{pick ? "Drag the pin to adjust." : "Tap the map where the hazard is."}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(Object.keys(HAZARD_META) as HazardKind[]).map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  aria-pressed={kind === k}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold ${kind === k ? "border-ink bg-ink text-white" : "border-frost"}`}
                >
                  <span className="h-2.5 w-2.5 rotate-45 rounded-[2px]" style={{ background: HAZARD_META[k].color }} />
                  {HAZARD_META[k].label}
                </button>
              ))}
            </div>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What should drivers know? (optional)"
              className="mt-3 w-full rounded-lg border border-frost px-3 py-2 outline-none focus:border-ink"
            />
            <button onClick={submitHazard} disabled={!pick || busy} className="mt-3 w-full rounded-full bg-ink py-2.5 font-bold text-white disabled:opacity-40">
              {busy ? "Adding…" : "Add to map"}
            </button>
          </div>
        )}

        {/* Radar timeline, like a weather desk */}
        {layers.radar && radar.frames.length > 0 && (
          <div className="absolute bottom-9 left-3 right-16 z-[1000] flex items-center gap-3 rounded-[var(--radius-panel)] bg-ink/95 md:bottom-3 px-3 py-2 text-white shadow-xl md:right-16 md:max-w-xl">
            <button onClick={() => setPlaying((p) => !p)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-ink" aria-label={playing ? "Pause radar" : "Play radar"}>
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-bold">
                  {current ? new Date(current.time * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""}
                </span>
                <span className="text-ice">{current?.kind === "nowcast" ? "Forecast" : "Radar, last 2 hours"}</span>
              </div>
              <input
                type="range"
                min={0}
                max={radar.frames.length - 1}
                value={Math.max(0, frame)}
                onChange={(e) => { setPlaying(false); setFrame(Number(e.target.value)); }}
                aria-label="Radar time"
                className="w-full accent-[var(--color-ice)]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {(["critical", "high", "medium", "low"] as const).map((p) => (
          <span key={p} className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: PRIORITY_META[p].color }} />
            {PRIORITY_META[p].label}
          </span>
        ))}
      </div>
      <p>Circles are help requests, with their urgency score. Squares are warm places. Diamonds are road hazards.</p>
    </div>
  );
}
