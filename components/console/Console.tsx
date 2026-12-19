"use client";

import Link from "next/link";
import { DrillBar, DrillToggle } from "@/components/DrillBar";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Radar, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Wordmark } from "@/components/Logo";
import { LiveMap } from "@/components/map";
import { PRIORITY_META } from "@/lib/catalog";
import { api, useArea, useLocalState, useNow, usePoll } from "@/lib/client";
import { isStaffUser, useSession } from "@/lib/session";
import { INCIDENT_TYPES, SERVICE_TYPES } from "@/lib/catalog";
import { CloudSun, LogOut, ShieldAlert } from "lucide-react";
import type { PublicUser } from "@/lib/types";
import { useRadar } from "@/lib/radar";
import type { Hazard, Incident, Shelter, Volunteer } from "@/lib/types";
import { Alerts } from "./Alerts";
import { Detail } from "./Detail";
import { Kpis } from "./Kpis";
import { Queue, type QueueFilter } from "./Queue";
import { type Unit } from "./shared";
import { sendAlert } from "@/lib/notify";
import { AlertsButton } from "@/components/AlertsButton";
import { useAllShelters, useLiveShelters } from "@/lib/live-shelters";

type Tab = "queue" | "map" | "detail";

export function Console() {
  const { user, loading } = useSession();
  if (loading) {
    return (
      <div className="console grid h-dvh place-items-center bg-night text-slate">
        <span className="pulse-dot">Checking your sign-in…</span>
      </div>
    );
  }
  if (!isStaffUser(user)) return <SignInRequired signedInAs={user} />;
  return <ConsoleInner user={user!} />;
}

function SignInRequired({ signedInAs }: { signedInAs: PublicUser | null }) {
  return (
    <div className="console grid min-h-dvh place-items-center bg-night px-4 text-white">
      <div className="max-w-md">
        <Wordmark dark />
        <ShieldAlert className="mt-10 h-8 w-8 text-amber" />
        <h1 className="display mt-3 text-5xl">Responders only</h1>
        <p className="mt-3 text-ice">
          The console shows names, phone numbers and exact locations, so it needs a responder or dispatcher account.
          {signedInAs ? ` You're signed in as ${signedInAs.name}, a ${signedInAs.role}.` : ""}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/login?next=/console" className="rounded-full bg-ice px-5 py-2.5 font-bold text-ink">Sign in as a responder</Link>
          <Link href="/" className="rounded-full border border-night-line px-5 py-2.5 font-semibold">Back to Frostline</Link>
        </div>
        <p className="mt-6 text-sm text-slate">Judging? The sign-in page has one-click demo accounts for a dispatcher, a paramedic and more.</p>
      </div>
    </div>
  );
}

function ConsoleInner({ user }: { user: PublicUser }) {
  const { area } = useArea();
  const { signOut } = useSession();
  const inc = usePoll<{ incidents: Incident[] }>("/api/incidents", 4000);
  const hz = usePoll<{ hazards: Hazard[] }>("/api/hazards", 10000);
  const sh = usePoll<{ shelters: Shelter[] }>("/api/shelters", 10000);
  const vo = usePoll<{ volunteers: Volunteer[] }>("/api/volunteers", 10000);
  const isDispatcher = user.role === "dispatcher";
  const [scope, setScope] = useState<"service" | "all">(isDispatcher ? "all" : "service");
  const serviceTypes = user.service ? SERVICE_TYPES[user.service] : null;
  const allIncidents = useMemo(() => inc.data?.incidents ?? [], [inc.data]);
  const incidents = useMemo(
    () =>
      scope === "service" && serviceTypes
        ? allIncidents.filter((i) => serviceTypes.includes(i.type) || i.assignee?.userId === user.id)
        : allIncidents,
    [allIncidents, scope, serviceTypes, user.id],
  );
  const hazards = hz.data?.hazards ?? [];
  const live = useLiveShelters(area);
  const shelters = useAllShelters(sh.data?.shelters, live.shelters);
  const volunteers = vo.data?.volunteers ?? [];

  const now = useNow(15_000);
  const clock = useNow(1_000);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<QueueFilter>("open");
  const [tab, setTab] = useState<Tab>("queue");
  const unit: Unit = { name: user.unit ?? user.name, service: user.service ?? "Dispatch" };
  const [sound, setSound] = useLocalState("fl:sound", false);
  const [radarOn, setRadarOn] = useState(false);
  const radar = useRadar(radarOn);
  const latestRadar = radar.frames.filter((f) => f.kind === "past").at(-1);
  const [flyTo, setFlyTo] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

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
    const urgent = fresh.filter((i) => i.priority === "critical" || i.priority === "high");
    if (urgent.length) {
      const top = urgent.sort((a, b) => b.score - a.score)[0];
      sendAlert({
        title: `${PRIORITY_META[top.priority].label} request ${top.ref}: score ${top.score}`,
        body: `${INCIDENT_TYPES[top.type].label}${top.address ? ` at ${top.address}` : ""}`,
        tag: `fl-console-${top.id}`,
        url: "/console",
        urgent: top.priority === "critical",
        sound: soundRef.current,
      });
    }
  }, [inc.data]);

  // Arriving from weather ops with ?near=lat,lng: centre the map on that asset.
  useEffect(() => {
    const near = new URLSearchParams(window.location.search).get("near");
    const [lat, lng] = (near ?? "").split(",").map(Number);
    if (Number.isFinite(lat) && Number.isFinite(lng) && near) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFlyTo({ lat, lng, zoom: 15, key: Date.now() });
      setTab("map");
    }
  }, []);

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
          <span className="rounded-full border border-night-line px-3 py-1 text-sm">
            On duty as <b>{unit.name}</b> <span className="text-slate">({isDispatcher ? "Dispatch" : unit.service})</span>
          </span>
          {serviceTypes && (
            <button
              onClick={() => setScope(scope === "service" ? "all" : "service")}
              aria-pressed={scope === "service"}
              className="rounded-full border border-night-line px-3 py-1 text-xs font-semibold hover:border-ice"
              title="Show only the request types your service is normally sent to"
            >
              {scope === "service" ? `${unit.service} calls only` : "All calls"}
            </button>
          )}

          <Link href="/console/weather" className="inline-flex items-center gap-1.5 rounded-full border border-night-line px-3 py-1 text-sm hover:border-ice">
            <CloudSun className="h-3.5 w-3.5" /> Weather ops
          </Link>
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
          <AlertsButton what="on urgent calls" dark />

          {!isDispatcher ? null : confirmReset ? (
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
          <button onClick={signOut} className="grid h-8 w-8 place-items-center rounded-full border border-night-line hover:border-ice" aria-label="Sign out" title="Sign out">
            <LogOut className="h-4 w-4" />
          </button>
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
