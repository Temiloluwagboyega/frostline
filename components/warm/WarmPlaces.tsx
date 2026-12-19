"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BadgeCheck, ChevronDown, Dog, Globe, LocateFixed, MapPinned, Navigation, Phone, Plus, Users } from "lucide-react";
import { SOURCE_LABEL, useAllShelters, useLiveShelters, type LiveSources } from "@/lib/live-shelters";
import { LiveMap } from "@/components/map";
import { Panel, Spinner } from "@/components/ui";
import { SHELTER_KIND } from "@/lib/catalog";
import { api, timeAgo, useArea, useNow, usePoll } from "@/lib/client";
import { distanceKm, formatKm } from "@/lib/cold";
import type { Place, Shelter, ShelterKind, ShelterStatus } from "@/lib/types";

type Filter = "all" | ShelterKind | "pets" | "space";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "warming", label: "Warming centres" },
  { id: "overnight", label: "Overnight" },
  { id: "charging", label: "Charging" },
  { id: "medical", label: "Medical" },
  { id: "pets", label: "Pets allowed" },
  { id: "space", label: "Has space" },
];

const STATUS_RANK: Record<ShelterStatus, number> = { open: 0, full: 1, closed: 2 };

export function WarmPlaces() {
  const { area, locating, locError, useMyLocation } = useArea();
  const { data, loading, error, refresh, setData } = usePoll<{ shelters: Shelter[] }>("/api/shelters", 10_000);
  const { data: placeData } = usePoll<{ places: Place[] }>(`/api/places?lat=${area.lat.toFixed(2)}&lng=${area.lng.toFixed(2)}`, 0);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [flyTo, setFlyTo] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const [pick, setPick] = useState<{ lat: number; lng: number } | null>(null);
  const now = useNow(30_000);
  const live = useLiveShelters(area);
  const all = useAllShelters(data?.shelters, live.shelters);

  const shelters = useMemo(() => {
    const list = all.map((s) => ({ ...s, km: distanceKm(area, s) }));
    return list
      .filter((s) => {
        if (filter === "all") return true;
        if (filter === "pets") return s.petsAllowed;
        if (filter === "space") return s.status === "open" && s.capacityKnown !== false && s.occupancy < s.capacity;
        return s.kind === filter;
      })
      .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.km - b.km);
  }, [all, filter, area]);

  const openCount = all.filter((s) => s.status === "open").length;
  const freeSpaces = all.filter((s) => s.status === "open" && s.capacityKnown !== false).reduce((n, s) => n + Math.max(0, s.capacity - s.occupancy), 0);
  const realCount = live.shelters.length;

  const update = (s: Shelter) =>
    setData((d) => (d ? { shelters: d.shelters.map((x) => (x.id === s.id ? s : x)) } : d));

  const selectShelter = (id: string) => {
    setSelected(id);
    const s = all.find((x) => x.id === id);
    if (s) setFlyTo({ lat: s.lat, lng: s.lng, zoom: 15, key: Date.now() });
    document.getElementById(`shelter-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-6 lg:px-4 lg:py-6">
      {/* Map: top on mobile, sticky side on desktop */}
      <div className="order-1 h-[40vh] lg:order-2 lg:sticky lg:top-20 lg:h-[calc(100dvh-7rem)] lg:overflow-hidden lg:rounded-[var(--radius-panel)] lg:border lg:border-frost">
        <LiveMap
          center={area}
          zoom={12}
          shelters={all}
          places={(placeData?.places ?? []).filter((p) => p.kind === "hospital" || p.kind === "pharmacy")}
          me={area.mode === "mine" ? area : null}
          onSelectShelter={selectShelter}
          flyTo={flyTo}
          pick={adding ? pick : null}
          onPick={adding ? setPick : undefined}
        />
      </div>

      <div className="order-2 px-4 pt-5 lg:order-1 lg:px-0 lg:pt-0">
        <h1 className="display text-4xl sm:text-5xl">Warm places</h1>
        <p className="mt-3 max-w-prose text-slate">
          {loading && !data ? (
            "Checking which places are open…"
          ) : (
            <>
              <b className="text-ink">{openCount} open now</b> with at least <b className="text-ink">{freeSpaces} free spaces</b>.
              {realCount > 0 ? ` ${realCount} of them are real listings from FEMA and OpenStreetMap.` : " Staff and volunteers update capacity live."}
            </>
          )}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <span className="text-slate">
            Distances from <b className="text-ink">{area.label}</b>
          </span>
          {area.mode !== "mine" && (
            <button
              onClick={useMyLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-full border border-frost bg-white px-3 py-1 font-semibold hover:border-ink disabled:opacity-60"
            >
              {locating ? <Spinner className="h-3.5 w-3.5" /> : <LocateFixed className="h-3.5 w-3.5" />} Use my location
            </button>
          )}
          {locError && <span className="w-full text-rescue-dark">{locError}</span>}
        </div>

        <div className="scroll-thin -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filter places">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${
                filter === f.id ? "bg-ink text-white" : "border border-frost bg-white text-slate hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {error && !data && (
          <p className="mt-4 rounded-[var(--radius-chip)] bg-white p-3 text-sm text-rescue-dark">
            Couldn&apos;t load warm places: {error}.{" "}
            <button className="font-bold underline" onClick={refresh}>
              Try again
            </button>
          </p>
        )}

        <Panel className="mt-4 overflow-hidden">
          {loading && !data ? (
            <div className="flex items-center gap-2 p-5 text-slate">
              <Spinner /> Loading places
            </div>
          ) : shelters.length === 0 ? (
            <div className="p-5">
              <p className="font-semibold">Nothing matches that filter.</p>
              <button className="mt-2 text-sm font-bold text-glacier underline" onClick={() => setFilter("all")}>
                Show all places
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-frost">
              {shelters.map((s) => (
                <ShelterRow
                  key={s.id}
                  shelter={s}
                  km={s.km}
                  now={now}
                  selected={selected === s.id}
                  onFocus={() => selectShelter(s.id)}
                  onUpdated={update}
                />
              ))}
            </ul>
          )}
        </Panel>

        <Sources sources={live.sources} loading={live.loading} />

        <div className="mt-4 flex flex-col gap-3 rounded-[var(--radius-panel)] bg-ink p-5 text-white sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="text-lg font-bold">Can&apos;t get there?</p>
            <p className="text-sm text-white/75">No car, no bus, or too cold to walk. Ask for a lift and a volunteer or responder will help.</p>
          </div>
          <Link href="/sos?type=shelter_needed" className="shrink-0 rounded-full bg-rescue px-5 py-2.5 text-center font-bold hover:bg-rescue-dark">
            Ask for a lift
          </Link>
        </div>

        <AddPlace
          open={adding}
          onToggle={() => {
            setAdding((a) => !a);
            if (!pick) setPick({ lat: area.lat, lng: area.lng });
          }}
          pick={pick}
          onAdded={(s) => {
            setData((d) => (d ? { shelters: [...d.shelters, s] } : d));
            setAdding(false);
            setPick(null);
            selectShelter(s.id);
          }}
        />
      </div>
    </div>
  );
}

function ShelterRow({
  shelter: s,
  km,
  now,
  selected,
  onFocus,
  onUpdated,
}: {
  shelter: Shelter;
  km: number;
  now: number;
  selected: boolean;
  onFocus: () => void;
  onUpdated: (s: Shelter) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [reported, setReported] = useState(false);
  const free = s.capacity - s.occupancy;
  const capKnown = s.capacityKnown !== false;
  const src = SOURCE_LABEL[s.source ?? "demo"];
  const pct = Math.min(100, Math.round((s.occupancy / s.capacity) * 100));
  const tone = s.status === "closed" ? "var(--color-slate)" : s.status === "full" ? "var(--color-amber)" : "var(--color-thaw)";

  const patch = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      const { shelter } = await api<{ shelter: Shelter }>(`/api/shelters/${s.id}`, "PATCH", payload);
      onUpdated(shelter);
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <li id={`shelter-${s.id}`} className={`scroll-mt-24 p-4 transition-colors ${selected ? "bg-frost/60" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <button onClick={onFocus} className="text-left">
            <span className="text-lg font-bold leading-tight hover:underline">{s.name}</span>
          </button>
          <p className="text-sm text-slate">
            {SHELTER_KIND[s.kind].label}, {s.hours}
          </p>
          {s.address && s.address !== "Address not listed" && <p className="text-sm text-slate">{s.address}</p>}
          <p
            className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${s.source === "fema" ? "text-glacier" : s.source === "demo" || !s.source ? "text-slate" : "text-thaw"}`}
            title={src.note}
          >
            {s.source === "fema" || s.source === "agency" ? <BadgeCheck className="h-3.5 w-3.5" /> : null}
            {src.label}
            {s.org ? `: ${s.org}` : ""}
          </p>
        </div>
        <span className="shrink-0 text-right text-sm font-bold">
          {formatKm(km)}
          <span className="block text-xs font-normal text-slate">away</span>
        </span>
      </div>

      {!capKnown ? (
        <p className="mt-3 rounded-[var(--radius-chip)] bg-frost px-3 py-2 text-sm">
          <b>Capacity not published.</b> {s.phone ? "Call ahead to check there's a bed." : "Check space before you travel."}
          {s.source === "fema" && s.occupancy > 0 ? ` ${s.occupancy} people staying now.` : ""}
        </p>
      ) : (
      <div className="mt-3">
        <div className="h-2 overflow-hidden rounded-full bg-frost" role="img" aria-label={`${s.occupancy} of ${s.capacity} spaces taken`}>
          <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${s.status === "closed" ? 0 : pct}%`, background: tone }} />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-sm">
          <span className="font-semibold" style={{ color: s.status === "open" ? "var(--color-thaw)" : s.status === "full" ? "#a86c00" : "var(--color-slate)" }}>
            {s.status === "closed" ? "Closed now" : s.status === "full" ? "Full" : `${free} ${free === 1 ? "space" : "spaces"} free`}
          </span>
          <span className="text-xs text-slate">{s.readOnly ? (s.source === "fema" ? "Live from FEMA" : "") : `Updated ${timeAgo(s.updatedAt, now)}`}</span>
        </div>
      </div>
      )}

      {(s.amenities.length > 0 || s.petsAllowed) && (
        <ul className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {s.petsAllowed && (
            <li className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-thaw/10 px-2 py-0.5 font-semibold text-thaw">
              <Dog className="h-3.5 w-3.5" /> Pets welcome
            </li>
          )}
          {s.amenities.map((a) => (
            <li key={a} className="rounded-[var(--radius-chip)] bg-frost px-2 py-0.5 text-ink">
              {a}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-sm font-bold text-white hover:bg-ink/85"
        >
          <Navigation className="h-3.5 w-3.5" /> Directions
        </a>
        {s.phone && (
          <a href={`tel:${s.phone.replace(/[^+\d]/g, "")}`} className="inline-flex items-center gap-1.5 rounded-full border border-frost px-3.5 py-1.5 text-sm font-semibold hover:border-ink">
            <Phone className="h-3.5 w-3.5" /> Call
          </a>
        )}
        {s.website && (
          <a href={s.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-frost px-3.5 py-1.5 text-sm font-semibold hover:border-ink">
            <Globe className="h-3.5 w-3.5" /> Website
          </a>
        )}
        {!s.readOnly && s.status === "open" && (
          <button
            disabled={busy || reported}
            onClick={async () => {
              if (await patch({ status: "full" })) setReported(true);
            }}
            className="rounded-full border border-frost px-3.5 py-1.5 text-sm font-semibold hover:border-ink disabled:opacity-60"
          >
            {reported ? "Thanks, marked full" : "Report it's full"}
          </button>
        )}
        {!s.readOnly && <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold text-slate hover:text-ink"
        >
          Update <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>}
      </div>

      {open && !s.readOnly && (
        <div className="mt-3 rounded-[var(--radius-chip)] border border-frost bg-snow p-3">
          <p className="text-xs text-slate">For staff and volunteers on site. Changes show for everyone straight away.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-sm font-semibold">
              <Users className="h-4 w-4" /> {s.occupancy} / {s.capacity}
            </span>
            <button
              disabled={busy || s.occupancy <= 0}
              onClick={() => patch({ delta: -1 })}
              className="h-8 w-10 rounded-full border border-frost bg-white font-bold disabled:opacity-40"
              aria-label="One person left"
            >
              −1
            </button>
            <button
              disabled={busy || s.occupancy >= s.capacity}
              onClick={() => patch({ delta: 1 })}
              className="h-8 w-10 rounded-full border border-frost bg-white font-bold disabled:opacity-40"
              aria-label="One person arrived"
            >
              +1
            </button>
            <span className="mx-1 h-5 w-px bg-frost" />
            {(["open", "full", "closed"] as ShelterStatus[]).map((st) => (
              <button
                key={st}
                disabled={busy}
                aria-pressed={s.status === st}
                onClick={() => patch({ status: st })}
                className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${
                  s.status === st ? "bg-ink text-white" : "border border-frost bg-white"
                }`}
              >
                {st}
              </button>
            ))}
            {busy && <Spinner className="h-3.5 w-3.5 text-slate" />}
          </div>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-rescue-dark">{err}</p>}
    </li>
  );
}

function AddPlace({
  open,
  onToggle,
  pick,
  onAdded,
}: {
  open: boolean;
  onToggle: () => void;
  pick: { lat: number; lng: number } | null;
  onAdded: (s: Shelter) => void;
}) {
  const [form, setForm] = useState({ name: "", kind: "warming" as ShelterKind, address: "", hours: "", capacity: "30", amenities: "", petsAllowed: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { shelter } = await api<{ shelter: Shelter }>("/api/shelters", "POST", {
        ...form,
        capacity: Number(form.capacity),
        amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
        lat: pick?.lat,
        lng: pick?.lng,
      });
      onAdded(shelter);
      setForm({ name: "", kind: "warming", address: "", hours: "", capacity: "30", amenities: "", petsAllowed: false });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const input = "mt-1 w-full rounded-[var(--radius-chip)] border border-frost bg-white px-3 py-2 text-base";

  return (
    <div className="mt-4 mb-6">
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full border border-ink px-4 py-2 text-sm font-bold hover:bg-ink hover:text-white"
      >
        <Plus className="h-4 w-4" /> {open ? "Cancel adding a place" : "Add a warm place"}
      </button>

      {open && (
        <Panel className="mt-3 p-4">
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
            <p className="flex items-start gap-2 text-sm text-slate sm:col-span-2">
              <MapPinned className="mt-0.5 h-4 w-4 shrink-0 text-rescue" />
              Tap the map or drag the orange pin to the entrance.
              {pick && (
                <span className="ml-auto shrink-0 tabular-nums text-ink">
                  {pick.lat.toFixed(4)}, {pick.lng.toFixed(4)}
                </span>
              )}
            </p>
            <label className="text-sm font-semibold sm:col-span-2">
              Name
              <input required className={input} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="St Mark's church hall" />
            </label>
            <label className="text-sm font-semibold">
              Type
              <select className={input} value={form.kind} onChange={(e) => set("kind", e.target.value as ShelterKind)}>
                {(Object.keys(SHELTER_KIND) as ShelterKind[]).map((k) => (
                  <option key={k} value={k}>
                    {SHELTER_KIND[k].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Spaces
              <input type="number" min={1} max={2000} className={input} value={form.capacity} onChange={(e) => set("capacity", e.target.value)} />
            </label>
            <label className="text-sm font-semibold">
              Address
              <input className={input} value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Street and nearest cross street" />
            </label>
            <label className="text-sm font-semibold">
              Hours
              <input className={input} value={form.hours} onChange={(e) => set("hours", e.target.value)} placeholder="Open 24 hours" />
            </label>
            <label className="text-sm font-semibold sm:col-span-2">
              What&apos;s there
              <input className={input} value={form.amenities} onChange={(e) => set("amenities", e.target.value)} placeholder="Hot drinks, phone charging, cots" />
              <span className="mt-1 block text-xs font-normal text-slate">Separate with commas.</span>
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
              <input type="checkbox" className="h-4 w-4 accent-ink" checked={form.petsAllowed} onChange={(e) => set("petsAllowed", e.target.checked)} />
              Pets are welcome
            </label>
            {err && <p className="text-sm text-rescue-dark sm:col-span-2">{err}</p>}
            <button disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 font-bold text-white disabled:opacity-60 sm:col-span-2 sm:justify-self-start">
              {busy && <Spinner />} Add place
            </button>
          </form>
        </Panel>
      )}
    </div>
  );
}

function Sources({ sources, loading }: { sources: LiveSources | null; loading: boolean }) {
  const line = (ok: boolean, text: string) => (
    <li className="flex items-start gap-2">
      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${ok ? "bg-thaw" : "bg-slate/40"}`} />
      <span>{text}</span>
    </li>
  );
  return (
    <details className="mt-4 rounded-[var(--radius-panel)] border border-frost bg-white p-4 text-sm">
      <summary className="cursor-pointer font-bold">Where these places come from</summary>
      <ul className="mt-3 space-y-2 text-slate">
        {loading ? (
          <li className="flex items-center gap-2"><Spinner className="h-3.5 w-3.5" /> Checking FEMA and OpenStreetMap…</li>
        ) : (
          <>
            {line(sources?.fema === "ok", sources?.fema === "ok"
              ? "FEMA National Shelter System: official shelters open right now within 150 miles, updated live. Empty when no disaster shelters are open nearby."
              : "FEMA National Shelter System didn't answer. Try again shortly.")}
            {line(sources?.osm !== "unavailable", sources?.osm === "ok"
              ? "OpenStreetMap: permanent emergency shelters within 25 km."
              : sources?.osm === "snapshot"
                ? "OpenStreetMap: permanent shelters, from our saved copy (the live servers are busy)."
                : "OpenStreetMap is busy right now, so permanent shelters may be missing.")}
          </>
        )}
        {line(true, "Listed by responders: warming centres opened for a storm. Staff update their capacity live.")}
        {line(true, "Demo listings: sample places for the Buffalo demo, so the app has something to show on a calm day.")}
      </ul>
    </details>
  );
}
