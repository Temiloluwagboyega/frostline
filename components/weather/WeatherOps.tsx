"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, ChevronDown, CloudSnow, Flame, Hospital, LayoutList, Map as MapIcon, Pause, Play, Search, SkipBack, SkipForward, Thermometer, X } from "lucide-react";
import { Wordmark } from "@/components/Logo";
import { DrillBar, DrillToggle } from "@/components/DrillBar";
import { useArea, usePoll } from "@/lib/client";
import { useRadar } from "@/lib/radar";
import type { Incident, Place, Shelter } from "@/lib/types";
import { ASSET_KIND_LABEL, toAssets, type Asset } from "./assets";
import type { AssetForecast, Level } from "./types";
import type { WeatherMapProps } from "./WeatherMap";
import { useAllShelters, useLiveShelters } from "@/lib/live-shelters";

const WeatherMap = dynamic<WeatherMapProps>(() => import("./WeatherMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-night-2" aria-label="Loading map" />,
});

const LEVEL_COLOR: Record<Level, string> = { ok: "var(--color-thaw)", watch: "var(--color-amber)", danger: "var(--color-rescue)" };
const LEVEL_LABEL: Record<Level, string> = { ok: "Clear", watch: "Watch", danger: "Danger" };
const RANK: Record<Level, number> = { ok: 0, watch: 1, danger: 2 };

function fmtTime(iso: string | null, withDay = true) {
  if (!iso) return "";
  const d = new Date(iso);
  const t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (!withDay) return t;
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400_000);
  const day = d.toDateString() === today.toDateString() ? "today" : d.toDateString() === tomorrow.toDateString() ? "tomorrow" : d.toLocaleDateString([], { weekday: "short" });
  return `${t} ${day}`;
}

/** Fetches forecasts for many assets, three at a time, and keeps them by asset id. */
function useForecasts(assets: Asset[], drill: boolean) {
  const [store, setStore] = useState<Record<string, AssetForecast>>({});
  const [pending, setPending] = useState<Set<string>>(new Set());
  const requested = useRef(new Set<string>());
  const queue = useRef<Asset[]>([]);
  const active = useRef(0);
  const drillRef = useRef(drill);

  // Drill on/off invalidates everything.
  useEffect(() => {
    drillRef.current = drill;
    requested.current.clear();
    queue.current = [];
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStore({});
  }, [drill]);

  const pump = () => {
    while (active.current < 3 && queue.current.length) {
      const a = queue.current.shift()!;
      const mode = drillRef.current;
      active.current += 1;
      setPending((p) => new Set(p).add(a.id));
      fetch(`/api/asset-forecast?lat=${a.lat.toFixed(3)}&lng=${a.lng.toFixed(3)}${mode ? "&drill=1" : ""}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((f: AssetForecast | null) => {
          if (f && mode === drillRef.current) setStore((s) => ({ ...s, [a.id]: f }));
        })
        .catch(() => {})
        .finally(() => {
          active.current -= 1;
          setPending((p) => {
            const n = new Set(p);
            n.delete(a.id);
            return n;
          });
          pump();
        });
    }
  };

  const want = (list: Asset[], front = false) => {
    const fresh = list.filter((a) => !requested.current.has(a.id));
    if (!fresh.length) return;
    fresh.forEach((a) => requested.current.add(a.id));
    queue.current = front ? [...fresh, ...queue.current] : [...queue.current, ...fresh];
    pump();
  };

  // Background scan: warm places and hospitals, up to 12.
  const scanKey = assets.map((a) => a.id).join("|");
  useEffect(() => {
    const priority = assets.filter((a) => a.kind !== "fire_station").slice(0, 12);
    want(priority);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanKey, drill]);

  return { forecasts: store, pending, want };
}

export function WeatherOps() {
  const { area, drill } = useArea();
  const { data: sh } = usePoll<{ shelters: Shelter[] }>("/api/shelters", 30000);
  const liveSh = useLiveShelters(area);
  const allShelters = useAllShelters(sh?.shelters, liveSh.shelters);
  const { data: pl } = usePoll<{ places: Place[] }>(`/api/places?lat=${area.lat.toFixed(2)}&lng=${area.lng.toFixed(2)}`, 0);
  const { data: inc } = usePoll<{ incidents: Incident[] }>("/api/incidents", 10000);

  const assets = useMemo(() => toAssets(allShelters, (pl?.places ?? []).filter((p) => p.kind !== "shelter")), [allShelters, pl]);
  const { forecasts, pending, want } = useForecasts(assets, drill);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [fly, setFly] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [heatOn, setHeatOn] = useState(true);
  const [radarOn, setRadarOn] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);

  const selected = assets.find((a) => a.id === selectedId) ?? null;
  useEffect(() => {
    if (selected) want([selected], true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, drill]);

  const risk = useMemo(() => {
    const r: Record<string, Level | undefined> = {};
    for (const a of assets) r[a.id] = forecasts[a.id]?.worst;
    return r;
  }, [assets, forecasts]);

  const atRisk = useMemo(
    () =>
      assets
        .filter((a) => forecasts[a.id])
        .map((a) => ({ a, f: forecasts[a.id] }))
        .sort((x, y) => RANK[y.f.worst] - RANK[x.f.worst] || (x.f.peakAt ?? "z").localeCompare(y.f.peakAt ?? "z")),
    [assets, forecasts],
  );
  const counts = useMemo(() => {
    const c = { danger: 0, watch: 0, ok: 0 } as Record<Level, number>;
    atRisk.forEach(({ f }) => (c[f.worst] += 1));
    return c;
  }, [atRisk]);

  const heat = useMemo(
    () =>
      heatOn
        ? (inc?.incidents ?? [])
            .filter((i) => i.status !== "resolved" && i.status !== "cancelled")
            .map((i) => ({ lat: i.lat, lng: i.lng, weight: i.score / 100 }))
        : null,
    [inc, heatOn],
  );

  // Radar timeline
  const radar = useRadar(radarOn);
  const pastCount = radar.frames.filter((f) => f.kind === "past").length;
  const [chosen, setChosen] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const frameIdx = chosen === -1 ? pastCount - 1 : chosen;
  useEffect(() => {
    if (!playing || !radar.frames.length) return;
    const t = setInterval(() => setChosen((f) => ((f === -1 ? pastCount - 1 : f) + 1) % radar.frames.length), 650);
    return () => clearInterval(t);
  }, [playing, radar.frames.length, pastCount]);
  const frame = radar.frames[frameIdx];

  const select = (a: Asset | null, flyThere = false) => {
    setSelectedId(a?.id ?? null);
    if (a && flyThere) setFly({ lat: a.lat, lng: a.lng, zoom: 13, key: Date.now() });
  };

  return (
    <div className="console flex h-dvh flex-col bg-night text-white">
      <DrillBar />
      <header className="flex items-center gap-3 border-b border-night-line bg-night-2 px-3 py-2 sm:px-4">
        <Link href="/console" aria-label="Back to dispatch">
          <Wordmark dark />
        </Link>
        <span className="hidden text-sm text-slate sm:inline">Weather operations · {area.label}</span>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden md:block">
            <DrillToggle dark />
          </span>
          <Link href="/console" className="inline-flex items-center gap-1.5 rounded-full border border-night-line px-3 py-1 text-sm hover:border-ice">
            <LayoutList className="h-3.5 w-3.5" /> Dispatch queue
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Rail */}
        <nav aria-label="Console" className="flex shrink-0 items-center gap-1 border-b border-night-line bg-night-2 px-2 py-1.5 md:w-[72px] md:flex-col md:border-b-0 md:border-r md:px-0 md:py-3">
          <RailLink href="/console" icon={<LayoutList className="h-5 w-5" />} label="Dispatch" />
          <RailLink href="/console/weather" icon={<CloudSnow className="h-5 w-5" />} label="Weather" active />
          <RailLink href="/map" icon={<MapIcon className="h-5 w-5" />} label="Map" />
          <span className="ml-auto md:hidden">
            <DrillToggle dark />
          </span>
        </nav>

        {/* Map stage */}
        <div className="relative min-h-0 flex-1">
          <WeatherMap
            center={area}
            assets={assets}
            risk={risk}
            selectedId={selectedId}
            onSelect={(id) => select(assets.find((a) => a.id === id) ?? null)}
            onAnchor={setAnchor}
            radarPath={radarOn ? frame?.path ?? null : null}
            radarHost={radar.host}
            heat={heat}
            flyTo={fly}
          />

          <div className="pointer-events-none absolute left-3 right-14 top-3 z-[1000] flex flex-wrap items-start gap-2">
            <AssetSearch assets={assets} onPick={(a) => select(a, true)} />
            <div className="pointer-events-auto flex gap-1.5">
              <LayerChip on={radarOn} set={setRadarOn} icon={<CloudSnow className="h-4 w-4" />} label="Radar" />
              <LayerChip on={heatOn} set={setHeatOn} icon={<Flame className="h-4 w-4" />} label="Incident heat" />
            </div>
          </div>

          {selected && (
            <AssetCard
              asset={selected}
              forecast={forecasts[selected.id]}
              loading={pending.has(selected.id) || !forecasts[selected.id]}
              anchor={anchor}
              onClose={() => select(null)}
            />
          )}

          {/* Legend + timeline, like a weather desk */}
          <div className="absolute bottom-3 left-3 right-3 z-[1000] space-y-2 md:right-[22rem] lg:right-[24rem]">
            {radarOn && (
              <div className="w-full max-w-sm rounded-lg border border-night-line bg-night-2/95 px-3 py-2 backdrop-blur">
                <div className="flex items-center justify-between text-[11px] text-slate">
                  <span>Precipitation intensity (dBZ)</span>
                  <span>Snow shows in blues</span>
                </div>
                <div
                  className="mt-1.5 h-2.5 rounded-sm"
                  style={{ background: "linear-gradient(90deg,#a8e6ff 0%,#6ec9f2 20%,#3d9be0 40%,#2b6fc7 60%,#1f45a3 80%,#140f6b 100%)" }}
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate">
                  {[5, 15, 25, 35, 45, 55].map((n) => (
                    <span key={n}>{n}</span>
                  ))}
                </div>
              </div>
            )}
            {radarOn && radar.frames.length > 0 && (
              <Timeline
                frames={radar.frames}
                index={frameIdx}
                pastCount={pastCount}
                playing={playing}
                onPlay={() => setPlaying((p) => !p)}
                onSeek={(i) => {
                  setPlaying(false);
                  setChosen(i);
                }}
              />
            )}
          </div>

          {/* Mobile: open the at-risk list as a sheet */}
          <button
            onClick={() => setSheetOpen(true)}
            className="absolute right-3 top-14 z-[1000] inline-flex items-center gap-1.5 rounded-full border border-night-line bg-night-2/95 px-3 py-1.5 text-sm font-semibold md:hidden"
          >
            <span className="h-2 w-2 rounded-full" style={{ background: counts.danger ? LEVEL_COLOR.danger : counts.watch ? LEVEL_COLOR.watch : LEVEL_COLOR.ok }} />
            {counts.danger + counts.watch} at risk
          </button>
        </div>

        {/* At-risk panel: side column on desktop, bottom sheet on mobile */}
        <aside
          className={`${sheetOpen ? "fixed inset-x-0 bottom-0 z-[1300] max-h-[70dvh] rounded-t-2xl" : "hidden"} flex flex-col border-night-line bg-night-2 md:static md:z-auto md:flex md:max-h-none md:w-[21rem] md:rounded-none md:border-l lg:w-[23rem]`}
          aria-label="Assets at risk"
        >
          <div className="flex items-start gap-3 border-b border-night-line p-4">
            <div className="flex-1">
              <h2 className="text-lg font-bold">Assets at risk in the next 24 hours</h2>
              <p className="mt-0.5 text-xs text-slate">
                Forecast for warm places and hospitals{drill ? ", storm drill" : ""}. Select one to see each hazard hour by hour.
              </p>
            </div>
            <button onClick={() => setSheetOpen(false)} className="text-slate hover:text-white md:hidden" aria-label="Close list">
              <X className="h-5 w-5" />
            </button>
          </div>
          <dl className="grid grid-cols-3 border-b border-night-line text-center">
            {(["danger", "watch", "ok"] as Level[]).map((l) => (
              <div key={l} className="border-r border-night-line px-2 py-3 last:border-r-0">
                <dd className="display text-3xl leading-none" style={{ color: LEVEL_COLOR[l] }}>
                  {counts[l]}
                </dd>
                <dt className="mt-1 text-[11px] text-slate">{LEVEL_LABEL[l]}</dt>
              </div>
            ))}
          </dl>
          <ul className="scroll-thin min-h-0 flex-1 overflow-y-auto">
            {atRisk.length === 0 && (
              <li className="p-4 text-sm text-slate">{assets.length ? "Checking the forecast for each asset…" : "Loading assets…"}</li>
            )}
            {atRisk.map(({ a, f }) => (
              <li key={a.id}>
                <button
                  onClick={() => {
                    select(a, true);
                    setSheetOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 border-b border-night-line px-4 py-3 text-left hover:bg-night-3 ${a.id === selectedId ? "bg-night-3" : ""}`}
                >
                  <KindIcon kind={a.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{a.name}</span>
                    <span className="block text-xs text-slate">
                      {f.worst === "ok" ? "No hazards expected" : `${hazardSummary(f)} · peak ${fmtTime(f.peakAt)}`}
                    </span>
                    <MiniStrip f={f} />
                  </span>
                  <span className="rounded px-1.5 py-0.5 text-[11px] font-bold" style={{ background: `color-mix(in srgb, ${LEVEL_COLOR[f.worst]} 22%, transparent)`, color: LEVEL_COLOR[f.worst] }}>
                    {LEVEL_LABEL[f.worst]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="border-t border-night-line px-4 py-2 text-[11px] text-slate">Forecast from Open-Meteo. Radar © RainViewer. Assets from Frostline and OpenStreetMap.</p>
        </aside>
        {sheetOpen && <div className="fixed inset-0 z-[1250] bg-black/50 md:hidden" onClick={() => setSheetOpen(false)} aria-hidden />}
      </div>
    </div>
  );
}

function hazardSummary(f: AssetForecast) {
  const names = f.hazards.filter((h) => h.worst === f.worst).map((h) => h.label.toLowerCase());
  const shown = names.slice(0, 2).join(", ");
  const rest = names.length - 2;
  return rest > 0 ? `${shown} +${rest} more` : shown;
}

function RailLink({ href, icon, label, active = false }: { href: string; icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold md:w-14 md:flex-col md:gap-1 md:px-0 md:py-2 ${
        active ? "bg-night-3 text-white" : "text-slate hover:text-white"
      }`}
    >
      <span className={active ? "text-ice" : ""}>{icon}</span>
      {label}
    </Link>
  );
}

function LayerChip({ on, set, icon, label }: { on: boolean; set: (v: boolean) => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={() => set(!on)}
      aria-pressed={on}
      className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold backdrop-blur ${
        on ? "border-ice/40 bg-night-3/95 text-white" : "border-night-line bg-night-2/90 text-slate hover:text-white"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function KindIcon({ kind }: { kind: Asset["kind"] }) {
  const Icon = kind === "hospital" ? Hospital : kind === "fire_station" ? Flame : Building2;
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-night-3 text-ice" title={ASSET_KIND_LABEL[kind]}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

/** Worst level per hour across all hazards. */
function MiniStrip({ f }: { f: AssetForecast }) {
  const cells = f.times.map((_, i) => f.hazards.reduce<Level>((w, h) => (RANK[h.hours[i]] > RANK[w] ? h.hours[i] : w), "ok"));
  return (
    <span className="mt-1.5 flex gap-px" aria-hidden>
      {cells.map((l, i) => (
        <span key={i} className="h-1.5 flex-1 rounded-[1px]" style={{ background: LEVEL_COLOR[l], opacity: l === "ok" ? 0.35 : 0.95 }} />
      ))}
    </span>
  );
}

function AssetSearch({ assets, onPick }: { assets: Asset[]; onPick: (a: Asset) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? assets.filter((a) => a.name.toLowerCase().includes(s) || ASSET_KIND_LABEL[a.kind].toLowerCase().includes(s)) : assets).slice(0, 8);
  }, [q, assets]);
  const pick = (a: Asset) => {
    onPick(a);
    setQ(a.name);
    setOpen(false);
  };
  return (
    <div className="pointer-events-auto relative w-full max-w-xs">
      <label htmlFor="asset-search" className="sr-only">
        Search assets
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
      <input
        id="asset-search"
        role="combobox"
        aria-expanded={open}
        aria-controls="asset-results"
        aria-autocomplete="list"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setHi(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(results.length - 1, h + 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
          if (e.key === "Enter" && results[hi]) pick(results[hi]);
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Search assets"
        className="h-10 w-full rounded-lg border border-night-line bg-night-2/95 pl-9 pr-8 text-sm text-white placeholder:text-slate backdrop-blur outline-none focus:border-ice"
      />
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
      {open && results.length > 0 && (
        <ul id="asset-results" role="listbox" className="absolute left-0 right-0 top-11 overflow-hidden rounded-lg border border-night-line bg-night-2 shadow-2xl">
          {results.map((a, i) => (
            <li
              key={a.id}
              role="option"
              aria-selected={i === hi}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(a);
              }}
              onMouseEnter={() => setHi(i)}
              className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${i === hi ? "bg-night-3" : ""}`}
            >
              <KindIcon kind={a.kind} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{a.name}</span>
                <span className="block text-xs text-slate">{a.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AssetCard({
  asset,
  forecast,
  loading,
  anchor,
  onClose,
}: {
  asset: Asset;
  forecast?: AssetForecast;
  loading: boolean;
  anchor: { x: number; y: number } | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number; pw: number }>({ w: 330, h: 360, pw: 1200 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.offsetWidth, h: el.offsetHeight, pw: el.parentElement?.clientWidth ?? 1200 }));
    ro.observe(el);
    if (el.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, []);

  // Anchor above the marker on wide screens; dock to the bottom on small ones.
  const docked = !anchor || box.pw < 640;
  const style: React.CSSProperties = docked
    ? {}
    : {
        left: Math.max(8, Math.min(box.pw - box.w - 8, anchor.x - box.w / 2)),
        top: Math.max(56, anchor.y - box.h - 22),
      };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`${asset.name} forecast`}
      style={style}
      className={`absolute z-[1100] w-[min(22rem,calc(100%-1.5rem))] rounded-xl border border-night-line bg-night-2/98 shadow-[0_20px_50px_-15px_rgba(0,0,0,.8)] backdrop-blur ${
        docked ? "bottom-36 left-3" : ""
      }`}
    >
      <div className="flex items-start gap-2 border-b border-night-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{asset.name}</p>
          <p className="text-xs text-slate">
            {ASSET_KIND_LABEL[asset.kind]} · {asset.detail}
          </p>
        </div>
        <button onClick={onClose} className="text-slate hover:text-white" aria-label="Close forecast">
          <X className="h-4 w-4" />
        </button>
      </div>

      {loading || !forecast ? (
        <div className="space-y-2 p-4" aria-busy>
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-4 animate-pulse rounded bg-night-3" />
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-baseline gap-2 px-4 pt-3">
            <Thermometer className="h-4 w-4 self-center" style={{ color: LEVEL_COLOR[forecast.worst] }} />
            <p className="text-sm">
              {forecast.worst === "ok" ? (
                <>No hazards in the next 24 hours</>
              ) : (
                <>
                  Peak risk <b>{fmtTime(forecast.peakAt)}</b>
                </>
              )}
              {forecast.drill && <span className="ml-1.5 rounded bg-amber px-1 text-[10px] font-bold text-ink">Drill</span>}
            </p>
          </div>
          <ul className="space-y-1 px-4 py-3">
            {forecast.hazards.map((h) => (
              <li key={h.key} className="grid grid-cols-[12px_1fr_auto] items-center gap-x-2.5 py-0.5">
                <span className="h-3 w-3 rounded-[2px]" style={{ background: LEVEL_COLOR[h.worst] }} aria-label={LEVEL_LABEL[h.worst]} />
                <span className="text-sm font-semibold">{h.label}</span>
                <span className="text-right text-[11px] text-slate">{h.detail}</span>
                <span />
                <span className="col-span-2 mt-1 flex gap-px" aria-hidden>
                  {h.hours.map((l, i) => (
                    <span key={i} className="h-2 flex-1 rounded-[1px]" style={{ background: LEVEL_COLOR[l], opacity: l === "ok" ? 0.28 : 1 }} />
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between px-4 pb-1 text-[10px] text-slate">
            <span>{fmtTime(forecast.times[0], false)}</span>
            <span>Next 24 hours</span>
            <span>{fmtTime(forecast.times[forecast.times.length - 1], false)}</span>
          </div>
          <div className="p-3">
            <Link
              href={`/console?near=${asset.lat.toFixed(4)},${asset.lng.toFixed(4)}`}
              className="block rounded-lg bg-glacier py-2.5 text-center text-sm font-bold text-white hover:bg-[#2369a3]"
            >
              View requests near this asset
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

function Timeline({
  frames,
  index,
  pastCount,
  playing,
  onPlay,
  onSeek,
}: {
  frames: { time: number; kind: "past" | "nowcast" }[];
  index: number;
  pastCount: number;
  playing: boolean;
  onPlay: () => void;
  onSeek: (i: number) => void;
}) {
  const cur = frames[Math.max(0, index)];
  const nowPct = frames.length > 1 ? ((pastCount - 1) / (frames.length - 1)) * 100 : 100;
  const pct = frames.length > 1 ? (Math.max(0, index) / (frames.length - 1)) * 100 : 0;
  const d = cur ? new Date(cur.time * 1000) : null;
  return (
    <div className="flex items-center gap-3 rounded-lg border border-night-line bg-night-2/95 px-3 py-2 backdrop-blur">
      <div className="flex items-center gap-1">
        <button onClick={() => onSeek(Math.max(0, index - 1))} className="grid h-8 w-8 place-items-center rounded-full text-slate hover:text-white" aria-label="Previous frame">
          <SkipBack className="h-4 w-4" />
        </button>
        <button onClick={onPlay} className="grid h-10 w-10 place-items-center rounded-full bg-glacier text-white" aria-label={playing ? "Pause radar" : "Play radar"}>
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
        </button>
        <button onClick={() => onSeek(Math.min(frames.length - 1, index + 1))} className="grid h-8 w-8 place-items-center rounded-full text-slate hover:text-white" aria-label="Next frame">
          <SkipForward className="h-4 w-4" />
        </button>
      </div>
      <div className="hidden w-24 shrink-0 sm:block">
        <p className="display text-xl leading-none">{d ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "--"}</p>
        <p className="mt-0.5 text-[11px] text-slate">{d ? d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) : ""}</p>
      </div>
      <div className="relative min-w-0 flex-1 pt-4">
        <span className="absolute top-0 text-[10px] text-slate">Observed</span>
        <span className="absolute top-0 -translate-x-1/2 rounded bg-night-3 px-1 text-[10px] font-semibold text-ice" style={{ left: `${nowPct}%` }}>
          Now
        </span>
        {pastCount < frames.length && <span className="absolute right-0 top-0 text-[10px] text-slate">Forecast</span>}
        <div className="relative h-1.5 rounded-full bg-night-line">
          <div className="absolute inset-y-0 left-0 rounded-full bg-glacier" style={{ width: `${pct}%` }} />
          <div className="absolute inset-y-0 rounded-r-full bg-white/10" style={{ left: `${nowPct}%`, right: 0 }} />
          <span className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-ice" style={{ left: `${nowPct}%` }} />
          <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-glacier" style={{ left: `${pct}%` }} />
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          value={Math.max(0, index)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Radar time"
          aria-valuetext={d ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : undefined}
          className="absolute inset-x-0 bottom-[-6px] h-5 w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}
