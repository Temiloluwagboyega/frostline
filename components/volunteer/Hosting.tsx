"use client";

import { useState } from "react";
import { BedDouble, Check, Lock, MapPin, Navigation, X } from "lucide-react";
import { Panel, Spinner } from "@/components/ui";
import { INCIDENT_TYPES, VULNERABILITIES } from "@/lib/catalog";
import { api, timeAgo } from "@/lib/client";
import { sendAlert, useOnChange } from "@/lib/notify";
import type { HostOffer, Incident, Volunteer } from "@/lib/types";

const UNTIL: Record<HostOffer["until"], string> = { tonight: "Tonight only", storm: "Until the storm ends", week: "Up to a week" };

/* ---------- The offer itself ---------- */

export function HostOfferCard({ me, setMe }: { me: Volunteer; setMe: (v: Volunteer) => void }) {
  const h = me.host;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    address: h?.address ?? "",
    beds: String(h?.beds ?? 2),
    until: h?.until ?? ("storm" as HostOffer["until"]),
    petsOk: h?.petsOk ?? false,
    kidsOk: h?.kidsOk ?? true,
    accessible: h?.accessible ?? false,
    smokeFree: h?.smokeFree ?? true,
    note: h?.note ?? "",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (host: Record<string, unknown> | null) => {
    setBusy(true);
    setErr(null);
    try {
      const { volunteer } = await api<{ volunteer: Volunteer }>("/api/volunteers", "PATCH", { host });
      setMe(volunteer);
      setEditing(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!h && !editing)
    return (
      <Panel className="p-4">
        <h3 className="flex items-center gap-2 font-bold">
          <BedDouble className="h-5 w-5 text-glacier" /> Have a spare warm room?
        </h3>
        <p className="mt-1 text-sm text-slate">
          Offer it for a night. Dispatchers ask you first, and you can say no. Your address is only shared with a guest you accept.
        </p>
        <button onClick={() => setEditing(true)} className="mt-3 rounded-full bg-ink px-4 py-2 text-sm font-bold text-white">
          Offer my home
        </button>
      </Panel>
    );

  if (h && !editing)
    return (
      <Panel className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="flex items-center gap-2 font-bold">
            <BedDouble className="h-5 w-5 text-glacier" /> Your warm room
          </h3>
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${h.active ? "bg-thaw/15 text-thaw" : "bg-frost text-slate"}`}>
            {h.active ? "Offered" : "Paused"}
          </span>
        </div>
        <p className="mt-2 text-sm">
          <b className="display text-2xl">{h.bedsFree}</b> of {h.beds} beds free · {UNTIL[h.until]}
        </p>
        <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {h.petsOk && <Chip>Pets OK</Chip>}
          {h.kidsOk && <Chip>Children OK</Chip>}
          {h.accessible && <Chip>Step-free</Chip>}
          {h.smokeFree && <Chip>Smoke-free</Chip>}
        </ul>
        <p className="mt-2 flex items-start gap-1.5 text-xs text-slate">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Only responders can see your room. A guest gets your address after you accept.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => setEditing(true)} className="rounded-full border border-frost px-3 py-1.5 text-sm font-semibold hover:border-ink">
            Edit
          </button>
          <button
            disabled={busy}
            onClick={() => save({ ...h, active: !h.active })}
            className="rounded-full border border-frost px-3 py-1.5 text-sm font-semibold hover:border-ink disabled:opacity-60"
          >
            {h.active ? "Pause offer" : "Offer again"}
          </button>
          <button disabled={busy} onClick={() => save(null)} className="rounded-full px-3 py-1.5 text-sm font-semibold text-slate hover:text-rescue-dark">
            Remove
          </button>
        </div>
        {err && <p className="mt-2 text-sm text-rescue-dark">{err}</p>}
      </Panel>
    );

  const input = "mt-1 w-full rounded-[var(--radius-chip)] border border-frost bg-white px-3 py-2 text-base";
  const box = (k: "petsOk" | "kidsOk" | "accessible" | "smokeFree", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-ink" checked={form[k]} onChange={(e) => set(k, e.target.checked)} />
      {label}
    </label>
  );
  return (
    <Panel className="p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({ ...form, beds: Number(form.beds), active: true });
        }}
        className="space-y-3"
      >
        <h3 className="flex items-center gap-2 font-bold">
          <BedDouble className="h-5 w-5 text-glacier" /> Offer a warm room
        </h3>
        <label className="block text-sm font-semibold">
          Address
          <input required className={input} value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Street, number and flat" />
          <span className="mt-1 flex items-center gap-1 text-xs font-normal text-slate">
            <Lock className="h-3 w-3" /> Never shown publicly. Shared with a guest only after you accept.
          </span>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-semibold">
            Beds or spaces
            <input type="number" min={1} max={12} className={input} value={form.beds} onChange={(e) => set("beds", e.target.value)} />
          </label>
          <label className="text-sm font-semibold">
            For how long
            <select className={input} value={form.until} onChange={(e) => set("until", e.target.value as HostOffer["until"])}>
              {(Object.keys(UNTIL) as HostOffer["until"][]).map((k) => (
                <option key={k} value={k}>{UNTIL[k]}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {box("kidsOk", "Children welcome")}
          {box("petsOk", "Pets welcome")}
          {box("accessible", "Step-free access")}
          {box("smokeFree", "Smoke-free")}
        </div>
        <label className="block text-sm font-semibold">
          Anything guests should know
          <input className={input} value={form.note} onChange={(e) => set("note", e.target.value)} placeholder="Ground floor, we have a generator" />
        </label>
        {err && <p className="text-sm text-rescue-dark">{err}</p>}
        <div className="flex gap-2">
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {busy && <Spinner className="h-3.5 w-3.5" />} {h ? "Save changes" : "Offer my room"}
          </button>
          <button type="button" onClick={() => setEditing(false)} className="rounded-full px-3 py-2 text-sm font-semibold text-slate">
            Cancel
          </button>
        </div>
      </form>
    </Panel>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <li className="rounded-[var(--radius-chip)] bg-frost px-2 py-0.5">{children}</li>;
}

/* ---------- Requests to take someone in ---------- */

export function HostRequests({ me, incidents, now, onChanged }: { me: Volunteer; incidents: Incident[]; now: number; onChanged: () => void }) {
  const mine = incidents.filter(
    (i) => i.placement && i.placement.volunteerId === me.id && (i.placement.status === "offered" || i.placement.status === "accepted"),
  );

  // Alert the host the moment a dispatcher asks them.
  useOnChange(
    mine,
    (prev, next) => {
      const before = new Set(prev.filter((i) => i.placement?.status === "offered").map((i) => i.id));
      const fresh = next.filter((i) => i.placement?.status === "offered" && !before.has(i.id));
      if (fresh.length)
        sendAlert({
          title: "Can you host someone tonight?",
          body: `${fresh[0].people} ${fresh[0].people === 1 ? "person" : "people"}: ${fresh[0].description.slice(0, 90)}`,
          tag: `fl-host-${fresh[0].id}`,
          url: "/volunteer",
          urgent: true,
        });
    },
    hostKey,
  );

  if (!mine.length) return null;
  return (
    <section className="mb-8">
      <h2 className="wide text-xl font-bold">Asked to host</h2>
      <div className="mt-3 space-y-3">
        {mine.map((i) => (
          <HostRequest key={i.id} incident={i} me={me} now={now} onChanged={onChanged} />
        ))}
      </div>
    </section>
  );
}

const hostKey = (list: Incident[]) => list.map((i) => `${i.id}:${i.placement?.status}`).join(",");

function HostRequest({ incident: i, me, now, onChanged }: { incident: Incident; me: Volunteer; now: number; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const p = i.placement!;
  const act = async (decision: "accept" | "decline" | "end") => {
    setBusy(decision);
    setErr(null);
    try {
      await api(`/api/incidents/${i.id}`, "PATCH", { action: "placement", decision });
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const accepted = p.status === "accepted";
  return (
    <Panel className={`p-4 ${accepted ? "" : "ring-2 ring-glacier"}`}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold">{i.ref}</span>
        <span className="text-slate">{INCIDENT_TYPES[i.type].label}</span>
        <span className="ml-auto text-xs text-slate">Asked by {p.offeredBy}, {timeAgo(p.at, now)}</span>
      </div>
      <p className="mt-2 text-lg font-bold">
        {i.name ?? "A neighbour"}, {i.people} {i.people === 1 ? "person" : "people"}
      </p>
      <p className="text-sm text-slate">{i.description}</p>
      {i.vulnerable.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {i.vulnerable.map((v) => (
            <Chip key={v}>{VULNERABILITIES[v].label}</Chip>
          ))}
        </ul>
      )}
      {p.note && <p className="mt-2 text-sm"><b>From dispatch:</b> {p.note}</p>}
      {accepted ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-thaw">
            <Check className="h-4 w-4" /> You&apos;re hosting. They can see your address and message you.
          </span>
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${me.lat},${me.lng}&destination=${i.lat},${i.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-frost px-3 py-1.5 text-sm font-semibold hover:border-ink"
          >
            <MapPin className="h-3.5 w-3.5" /> Where they are now
          </a>
          <a href={`/track/${i.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-frost px-3 py-1.5 text-sm font-semibold hover:border-ink">
            <Navigation className="h-3.5 w-3.5" /> Open chat
          </a>
          <button disabled={!!busy} onClick={() => act("end")} className="ml-auto rounded-full px-3 py-1.5 text-sm font-semibold text-slate hover:text-ink">
            {busy === "end" ? <Spinner className="h-3.5 w-3.5" /> : "End stay"}
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button disabled={!!busy} onClick={() => act("accept")} className="inline-flex items-center gap-1.5 rounded-full bg-thaw px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {busy === "accept" ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-4 w-4" />} Yes, they can stay
          </button>
          <button disabled={!!busy} onClick={() => act("decline")} className="inline-flex items-center gap-1.5 rounded-full border border-frost px-4 py-2 text-sm font-semibold hover:border-ink disabled:opacity-60">
            {busy === "decline" ? <Spinner className="h-3.5 w-3.5" /> : <X className="h-4 w-4" />} Not tonight
          </button>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-rescue-dark">{err}</p>}
    </Panel>
  );
}
