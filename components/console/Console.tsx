"use client";

import Link from "next/link";
import { DrillBar, DrillToggle } from "@/components/DrillBar";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Radar, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Wordmark } from "@/components/Logo";
import { LiveMap } from "@/components/map";
import { PRIORITY_META } from "@/lib/catalog";
import { api, useArea, useLocalState, useNow, usePoll } from "@/lib/client";
import { useRadar } from "@/lib/radar";
import type { Hazard, Incident, Shelter, Volunteer } from "@/lib/types";
import { Alerts } from "./Alerts";
import { Detail } from "./Detail";
import { Kpis } from "./Kpis";
import { Queue, type QueueFilter } from "./Queue";
import { beep, SERVICES, type Unit } from "./shared";

type Tab = "queue" | "map" | "detail";

export function Console() {
  const { area } = useArea();
  const inc = usePoll<{ incidents: Incident[] }>("/api/incidents", 4000);
  const hz = usePoll<{ hazards: Hazard[] }>("/api/hazards", 10000);
  const sh = usePoll<{ shelters: Shelter[] }>("/api/shelters", 10000);
  const vo = usePoll<{ volunteers: Volunteer[] }>("/api/volunteers", 10000);
  const incidents = useMemo(() => inc.data?.incidents ?? [], [inc.data]);
  const hazards = hz.data?.hazards ?? [];
  const shelters = sh.data?.shelters ?? [];
  const volunteers = vo.data?.volunteers ?? [];

  const now = useNow(15_000);
  const clock = useNow(1_000);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<QueueFilter>("open");
  const [tab, setTab] = useState<Tab>("queue");
  const [unit, setUnit] = useLocalState<Unit>("fl:unit", { name: "Medic 12", service: "EMS" });
  const [sound, setSound] = useLocalState("fl:sound", false);
  const [radarOn, setRadarOn] = useState(false);
  const radar = useRadar(radarOn);
  const latestRadar = radar.frames.filter((f) => f.kind === "past").at(-1);
  const [flyTo, setFlyTo] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [editingUnit, setEditingUnit] = useState(false);

  // Highlight requests that arrive while the console is open; beep for urgent ones.
  const seen = useRef<Set<string> | null>(null);
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);
  useEffect(() => {
    if (!inc.data) return;
    const ids = inc.data.incidents.map((i) => i.id);
    if (seen.current === null) {
      seen.current = new Set(ids);
      return;
    }
    const fresh = inc.data.incidents.filter((i) => !seen.current!.has(i.id));
    ids.forEach((id) => seen.current!.add(id));
    // A burst of brand-new ids means the demo was reset, not a flood of emergencies.
    if (!fresh.length || fresh.length > 5) return;
    const freshIds = fresh.map((i) => i.id);
    setFlash((prev) => new Set([...prev, ...freshIds]));
    setTimeout(() => setFlash((prev) => new Set([...prev].filter((id) => !freshIds.includes(id)))), 8000);
    if (soundRef.current && fresh.some((i) => i.priority === "critical" || i.priority === "high")) beep();
  }, [inc.data]);

  const selected = incidents.find((i) => i.id === selectedId) ?? null;

  const select = (id: string) => {
    setSelectedId(id);
    const i = incidents.find((x) => x.id === id);
    if (i) setFlyTo({ lat: i.lat, lng: i.lng, zoom: 14, key: Date.now() });
    setTab("detail");
  };

  const reset = async () => {
    setResetting(true);
    try {
      await api("/api/reset", "POST");
      seen.current = null;
      setSelectedId(null);
      await Promise.all([inc.refresh(), hz.refresh(), sh.refresh(), vo.refresh()]);
    } finally {
      setResetting(false);
      setConfirmReset(false);
    }
  };

  const refreshAll = () => {
    inc.refresh();
    vo.refresh();
  };

  const criticalOpen = incidents.filter((i) => i.priority === "critical" && i.status !== "resolved" && i.status !== "cancelled").length;

  return (
    <div className="console flex h-dvh flex-col bg-night text-white">
      <DrillBar />
      {/* Top bar */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-night-line bg-night-2 px-4 py-2.5">
        <Link href="/" aria-label="Frostline resident app">
          <Wordmark dark />
        </Link>
        <span className="hidden text-sm text-slate sm:inline">Responder console · {area.label}</span>
        <span className="hidden items-center gap-1.5 text-xs text-slate lg:flex" aria-live="off">
          <span className="h-2 w-2 rounded-full bg-thaw pulse-dot" />
          Live · {new Date(clock).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}
        </span>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {editingUnit ? (
            <form
              className="flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const name = String(f.get("name") ?? "").trim();
                if (name) setUnit({ name, service: String(f.get("service")) });
                setEditingUnit(false);
              }}
            >
              <label className="sr-only" htmlFor="unit-name">
                Unit name
              </label>
              <input
                id="unit-name"
                name="name"
                defaultValue={unit.name}
                autoFocus
                className="w-28 rounded-md border border-night-line bg-night px-2 py-1 text-sm text-white"
              />
              <label className="sr-only" htmlFor="unit-service">
                Service
              </label>
              <select id="unit-service" name="service" defaultValue={unit.service} className="rounded-md border border-night-line bg-night px-2 py-1 text-sm text-white">
                {SERVICES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button type="submit" className="rounded-md bg-ice px-2.5 py-1 text-sm font-bold text-ink">
                Save
              </button>
            </form>
          ) : (
            <button
              onClick={() => setEditingUnit(true)}
              className="rounded-full border border-night-line px-3 py-1 text-sm hover:border-ice"
              title="Change which unit you are"
            >
              On duty as <b>{unit.name}</b> <span className="text-slate">({unit.service})</span>
            </button>
          )}

          <DrillToggle dark />

          <button
            onClick={() => setSound(!sound)}
            aria-pressed={sound}
            className="grid h-8 w-8 place-items-center rounded-full border border-night-line hover:border-ice"
            title={sound ? "Mute alerts for new urgent requests" : "Play a sound for new urgent requests"}
            aria-label={sound ? "Mute new-request sound" : "Turn on new-request sound"}
          >
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate" />}
          </button>

          {confirmReset ? (
            <span className="flex items-center gap-1.5 text-sm">
              <span className="text-slate">Restore the demo city?</span>
              <button onClick={reset} disabled={resetting} className="rounded-full bg-amber px-3 py-1 font-bold text-ink disabled:opacity-60">
                {resetting ? "Resetting…" : "Reset"}
              </button>
              <button onClick={() => setConfirmReset(false)} className="rounded-full px-2 py-1 text-slate hover:text-white">
                Keep
              </button>
            </span>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-night-line px-3 py-1 text-sm hover:border-ice"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset demo
            </button>
          )}

          <Link href="/" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm text-slate hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> Resident app
          </Link>
        </div>
      </header>

      {/* Mobile tabs */}
      <div role="tablist" aria-label="Console sections" className="grid grid-cols-3 border-b border-night-line bg-night-2 lg:hidden">
        {(["queue", "map", "detail"] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`py-2.5 text-sm font-semibold ${tab === t ? "border-b-2 border-rescue text-white" : "text-slate"}`}
          >
            {t === "queue" ? `Queue${criticalOpen ? ` (${criticalOpen} critical)` : ""}` : t === "map" ? "Map" : selected ? "Details" : "Warnings"}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[340px_minmax(0,1fr)_380px]">
        <aside className={`${tab === "queue" ? "flex" : "hidden"} min-h-0 flex-col border-night-line bg-night-2 lg:flex lg:border-r`}>
          <Queue
            incidents={incidents}
            filter={filter}
            onFilter={setFilter}
            selectedId={selectedId}
            onSelect={select}
            flash={flash}
            now={now}
            loading={inc.loading}
            error={inc.error}
          />
        </aside>

        <section className={`${tab === "map" ? "flex" : "hidden"} min-h-0 flex-col lg:flex`} aria-label="Live map">
          <Kpis incidents={incidents} volunteers={volunteers} shelters={shelters} />
          <div className="relative min-h-[320px] flex-1">
            <LiveMap
              center={area}
              zoom={12}
              dark
              incidents={incidents}
              hazards={hazards}
              shelters={shelters}
              volunteers={volunteers}
              selectedId={selectedId}
              onSelectIncident={select}
              flyTo={flyTo}
              radarPath={radarOn ? latestRadar?.path ?? null : null}
              radarHost={radar.host}
            />
            <div className="pointer-events-none absolute inset-x-3 top-3 z-[500] flex justify-between gap-2">
              <button
                onClick={() => setRadarOn((r) => !r)}
                aria-pressed={radarOn}
                className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold shadow-lg ${
                  radarOn ? "bg-ice text-ink" : "bg-night-2/90 text-white"
                }`}
              >
                <Radar className="h-3.5 w-3.5" />
                {radarOn
                  ? latestRadar
                    ? `Radar ${new Date(latestRadar.time * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
                    : "Loading radar…"
                  : "Show radar"}
              </button>
            </div>
            <Legend />
          </div>
        </section>

        <aside className={`${tab === "detail" ? "flex" : "hidden"} min-h-0 flex-col border-night-line bg-night-2 lg:flex lg:border-l`}>
          {selected ? (
            <Detail
              key={selected.id}
              incident={selected}
              unit={unit}
              volunteers={volunteers}
              now={now}
              onChanged={refreshAll}
              onClose={() => {
                setSelectedId(null);
                setTab("queue");
              }}
            />
          ) : (
            <Alerts lat={area.lat} lng={area.lng} label={area.label} shelters={shelters} />
          )}
        </aside>
      </div>
    </div>
  );
}

function Legend() {
  const dot = (c: string, cls = "rounded-full") => <span className={`inline-block h-2.5 w-2.5 ${cls}`} style={{ background: c }} />;
  return (
    <div className="absolute bottom-3 left-3 z-[500] rounded-lg bg-night-2/90 px-3 py-2 text-[11px] text-ice shadow-lg backdrop-blur">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
        {(["critical", "high", "medium", "low"] as const).map((p) => (
          <li key={p} className="flex items-center gap-1.5">
            {dot(PRIORITY_META[p].color)} {PRIORITY_META[p].label}
          </li>
        ))}
        <li className="flex items-center gap-1.5">{dot("#1f9d6e", "rounded-[2px]")} Warm place</li>
        <li className="flex items-center gap-1.5">{dot("#5fb6e8", "rotate-45 rounded-[1px]")} Road hazard</li>
        <li className="flex items-center gap-1.5">{dot("#7c5cff")} Volunteer</li>
      </ul>
    </div>
  );
}
