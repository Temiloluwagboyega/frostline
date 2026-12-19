"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { BedDouble, Check, Copy, MessageSquare, Navigation, Phone, Send, ShieldCheck, Tent, Truck, UserRound } from "lucide-react";
import { INCIDENT_TYPES, PRIORITY_META, STATUS_FLOW, STATUS_META, VULNERABILITIES } from "@/lib/catalog";
import { distanceKm, formatKm } from "@/lib/cold";
import { api, timeAgo, useNow, usePoll } from "@/lib/client";
import { sendAlert, useOnChange } from "@/lib/notify";
import { AlertsButton } from "@/components/AlertsButton";
import { rememberRequest } from "@/lib/offline-queue";
import { WHILE_YOU_WAIT } from "@/lib/guidance";
import type { Incident, Shelter } from "@/lib/types";
import { LiveMap } from "@/components/map";
import { Panel, PriorityBadge, Spinner } from "@/components/ui";
import { useAllShelters, useLiveShelters } from "@/lib/live-shelters";

export default function TrackPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Track />
    </Suspense>
  );
}

function Loading() {
  return (
    <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-16 text-slate">
      <Spinner /> Loading your request…
    </div>
  );
}

function Track() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get("new") === "1";
  const { data, error, refresh, setData } = usePoll<{ incident: Incident }>(`/api/incidents/${id}`, 4000);
  const { data: sh } = usePoll<{ shelters: Shelter[] }>("/api/shelters", 20000);
  const now = useNow(15000);
  const inc = data?.incident;
  const live = useLiveShelters(inc ? { lat: inc.lat, lng: inc.lng } : null);
  const allShelters = useAllShelters(sh?.shelters, live.shelters);

  useEffect(() => {
    if (inc && !inc.redacted) rememberRequest(inc.id, inc.ref);
  }, [inc?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tell the person in trouble the moment anything changes, even if the phone is in a pocket.
  useOnChange(
    inc && !inc.redacted ? inc : undefined,
    (prev, next) => {
      const url = `/track/${next.id}`;
      if (prev.status !== next.status) {
        const who = next.assignee ? `${next.assignee.name}${next.assignee.unit ? ` (${next.assignee.unit})` : ""}` : "Responders";
        const body =
          next.status === "assigned" ? `${who} took your request.`
          : next.status === "en_route" ? `${who} is on the way${next.assignee?.etaMinutes ? `, about ${next.assignee.etaMinutes} min` : ""}.`
          : next.status === "on_scene" ? `${who} has arrived. Look for them.`
          : next.status === "resolved" ? "Your request is marked resolved."
          : "Your request was cancelled.";
        sendAlert({ title: STATUS_META[next.status].resident, body, tag: `fl-${next.id}`, url, urgent: next.status === "on_scene" });
        return;
      }
      if (prev.placement?.status !== next.placement?.status && next.placement?.status === "accepted") {
        sendAlert({ title: "A warm room is ready for you", body: `${next.placement.hostName} can host you${next.placement.address ? ` at ${next.placement.address}` : ""}. Tap for directions.`, tag: `fl-${next.id}-host`, url, urgent: true });
        return;
      }
      const fresh = next.messages.slice(prev.messages.length).filter((m) => m.from === "responder" || m.from === "volunteer");
      if (fresh.length) sendAlert({ title: `Message from ${fresh.at(-1)!.name ?? "your crew"}`, body: fresh.at(-1)!.text, tag: `fl-${next.id}-msg`, url });
    },
    statusKey,
  );

  const shelters = useMemo(
    () =>
      inc
        ? allShelters
            .filter((s) => s.status === "open")
            .map((s) => ({ ...s, km: distanceKm(inc, s) }))
            .sort((a, b) => a.km - b.km)
            .slice(0, 3)
        : [],
    [allShelters, inc],
  );

  if (error && !inc) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="display text-3xl">We couldn&apos;t load this request</h1>
        <p className="mt-3 text-slate">{error}</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-ink px-5 py-2.5 font-bold text-white">Go home</Link>
      </div>
    );
  }
  if (!inc) return <Loading />;

  const meta = STATUS_META[inc.status];
  const stepIdx = STATUS_FLOW.indexOf(inc.status);
  const assignedAt = [...inc.timeline].reverse().find((t) => t.note.includes("took this request"))?.at;
  const etaLeft =
    inc.assignee?.etaMinutes != null && assignedAt && (inc.status === "assigned" || inc.status === "en_route")
      ? Math.max(1, Math.round(inc.assignee.etaMinutes - (now - new Date(assignedAt).getTime()) / 60000))
      : null;
  const closed = inc.status === "resolved" || inc.status === "cancelled";

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      {isNew && (
        <div role="status" className="mb-6 flex items-start gap-3 rounded-[var(--radius-panel)] bg-thaw p-4 text-white">
          <Check className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            <b>Request sent.</b> Responders can see it now. Keep this page open: it updates by itself. Your reference is <b>{inc.ref}</b>.
          </p>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-6">
          <header>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-bold">{inc.ref}</span>
              <span className="text-slate">{INCIDENT_TYPES[inc.type].label}</span>
              <PriorityBadge priority={inc.priority} score={inc.score} />
            </div>
            <h1 className="display mt-3 text-4xl md:text-6xl" aria-live="polite">
              {meta.resident}
            </h1>
            {etaLeft != null && (
              <p className="mt-3 text-2xl font-semibold">
                About <span className="display text-glacier">{etaLeft} min</span> away
              </p>
            )}
            {!closed && !inc.redacted && (
              <div className="mt-4">
                <AlertsButton what="when help is on the way" />
              </div>
            )}
            {inc.status === "reported" && (
              <p className="mt-3 text-lg text-slate">
                Your request is {inc.priority === "critical" ? "at the top of" : "in"} the responders&apos; queue. Sent {timeAgo(inc.createdAt, now)}.
              </p>
            )}
          </header>

          {/* Progress */}
          {inc.status !== "cancelled" && (
            <ol className="grid grid-cols-5 gap-1.5" aria-label="Progress">
              {STATUS_FLOW.map((s, i) => (
                <li key={s}>
                  <span className={`block h-2 rounded-full ${i <= stepIdx ? (s === "resolved" ? "bg-thaw" : "bg-glacier") : "bg-frost"} ${i === stepIdx && !closed ? "pulse-dot" : ""}`} />
                  <span className={`mt-1.5 block text-[11px] font-semibold leading-tight sm:text-xs ${i <= stepIdx ? "text-ink" : "text-slate"}`}>{STATUS_META[s].label}</span>
                </li>
              ))}
            </ol>
          )}

          {!inc.redacted && inc.placement && (inc.placement.status === "offered" || inc.placement.status === "accepted") && (
            <Panel className={`p-4 ${inc.placement.status === "accepted" ? "ring-2 ring-thaw" : ""}`}>
              <p className="flex items-center gap-2 font-bold">
                <BedDouble className="h-5 w-5 text-glacier" />
                {inc.placement.status === "accepted" ? `${inc.placement.hostName} has a warm room for you` : "Finding you a warm room nearby"}
              </p>
              {inc.placement.status === "offered" ? (
                <p className="mt-1 text-sm text-slate">A dispatcher has asked a neighbour who offered their home. You&apos;ll be told here as soon as they answer.</p>
              ) : (
                <>
                  {inc.placement.address && <p className="mt-1 text-sm">{inc.placement.address}</p>}
                  <p className="mt-1 text-sm text-slate">They&apos;re a Frostline volunteer. Message them below to say when you&apos;re coming.</p>
                  {inc.placement.lat != null && inc.placement.lng != null && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${inc.placement.lat},${inc.placement.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-bold text-white"
                    >
                      <Navigation className="h-4 w-4" /> Directions to the room
                    </a>
                  )}
                </>
              )}
            </Panel>
          )}

          {inc.assignee && (
            <Panel className="flex items-center gap-4 p-4">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-ink text-white">
                {inc.assignee.kind === "volunteer" ? <UserRound className="h-6 w-6" /> : <Truck className="h-6 w-6" />}
              </span>
              <span className="flex-1">
                <span className="block font-bold">{inc.assignee.name}</span>
                <span className="text-sm text-slate">
                  {inc.assignee.kind === "volunteer" ? "Community volunteer, checked by Frostline" : `${inc.assignee.unit ?? "Emergency services"} crew`}
                </span>
              </span>
              <ShieldCheck className="h-5 w-5 text-thaw" />
            </Panel>
          )}

          <div className="h-72 overflow-hidden rounded-[var(--radius-panel)] border border-frost md:h-80">
            <LiveMap center={inc} zoom={14} me={inc} shelters={shelters} />
          </div>

          {inc.redacted ? (
            <Panel className="p-4 text-sm text-slate">
              You&apos;re viewing a shared link, so names, phone numbers and messages are hidden. Open it on the phone that sent the request to chat with the crew.
            </Panel>
          ) : (
            <Chat incident={inc} onSent={(i) => setData({ incident: i })} />
          )}

          <Panel className="p-4">
            <h2 className="font-bold">Timeline</h2>
            <ol className="mt-3 space-y-3 border-l-2 border-frost pl-4">
              {[...inc.timeline].reverse().map((t, i) => (
                <li key={i} className="relative">
                  <span className={`absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full ${i === 0 ? "bg-glacier" : "bg-ice"}`} />
                  <p className="font-semibold">{t.note}</p>
                  <p className="text-xs text-slate">
                    {new Date(t.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, {t.by}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <aside className="space-y-6">
          {!closed && (
            <Panel className="border-ink p-4">
              <h2 className="display text-2xl">While you wait</h2>
              <ul className="mt-3 space-y-2.5">
                {WHILE_YOU_WAIT[inc.type].map((t) => (
                  <li key={t} className="flex gap-3 text-[15px] leading-snug">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-thaw" />
                    {t}
                  </li>
                ))}
              </ul>
              <a href="tel:911" className="mt-4 flex items-center gap-2 text-sm font-semibold text-rescue-dark">
                <Phone className="h-4 w-4" /> Things got worse? Call 911 (or 112) now.
              </a>
            </Panel>
          )}

          <Panel className="p-4">
            <h2 className="font-bold">Why it&apos;s {PRIORITY_META[inc.priority].label.toLowerCase()} priority</h2>
            <p className="text-sm text-slate">Responders see the same reasons. Add details in the chat if something is missing.</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {inc.reasons.map((r) => (
                <li key={r} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate" />{r}</li>
              ))}
            </ul>
            {inc.vulnerable.length > 0 && (
              <p className="mt-3 text-sm"><b>At-risk people:</b> {inc.vulnerable.map((v) => VULNERABILITIES[v].label.toLowerCase()).join(", ")}</p>
            )}
          </Panel>

          {shelters.length > 0 && (
            <Panel className="p-4">
              <h2 className="flex items-center gap-2 font-bold"><Tent className="h-4 w-4 text-thaw" /> Nearest warm places</h2>
              <ul className="mt-2 divide-y divide-frost">
                {shelters.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="flex-1">
                      <span className="block font-semibold">{s.name}</span>
                      <span className="text-slate">{formatKm(s.km)} · {s.capacityKnown === false ? "call ahead" : `${s.capacity - s.occupancy} spaces free`}</span>
                    </span>
                    <a target="_blank" rel="noopener" href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`} className="font-semibold text-glacier">
                      Directions
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {!inc.redacted && <Actions incident={inc} refresh={refresh} />}
        </aside>
      </div>
    </div>
  );
}

function Chat({ incident, onSent }: { incident: Incident; onSent: (i: Incident) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const { incident: i } = await api<{ incident: Incident }>(`/api/incidents/${incident.id}`, "PATCH", { action: "message", from: "reporter", name: incident.name, text });
      onSent(i);
      setText("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel className="p-4">
      <h2 className="flex items-center gap-2 font-bold"><MessageSquare className="h-4 w-4 text-glacier" /> Messages with your crew</h2>
      <ul className="scroll-thin mt-3 max-h-64 space-y-2 overflow-y-auto">
        {incident.messages.length === 0 && <li className="text-sm text-slate">No messages yet. Tell them anything that changes, like your fuel running out.</li>}
        {incident.messages.map((m, i) => {
          const mine = m.from === "reporter";
          return (
            <li key={i} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <span className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${mine ? "rounded-br-sm bg-ink text-white" : "rounded-bl-sm bg-frost"}`}>
                {!mine && <span className="block text-xs font-bold text-glacier">{m.name ?? (m.from === "volunteer" ? "Volunteer" : "Responder")}</span>}
                {m.text}
                <span className={`mt-0.5 block text-[10px] ${mine ? "text-ice" : "text-slate"}`}>{new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <form onSubmit={send} className="mt-3 flex gap-2">
        <label className="sr-only" htmlFor="chat">Message</label>
        <input id="chat" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message" className="flex-1 rounded-full border border-frost bg-white px-4 py-2.5 outline-none focus:border-ink" />
        <button disabled={busy || !text.trim()} className="grid h-11 w-11 place-items-center rounded-full bg-ink text-white disabled:opacity-40" aria-label="Send message">
          {busy ? <Spinner /> : <Send className="h-4 w-4" />}
        </button>
      </form>
      {err && <p className="mt-2 text-sm text-rescue-dark">{err}</p>}
    </Panel>
  );
}

function Actions({ incident, refresh }: { incident: Incident; refresh: () => void }) {
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const closed = incident.status === "resolved" || incident.status === "cancelled";

  const share = async () => {
    const url = window.location.origin + `/track/${incident.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: `Frostline request ${incident.ref}`, url }); return; } catch {}
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const safe = async () => {
    await api(`/api/incidents/${incident.id}`, "PATCH", { action: "status", status: "cancelled", by: incident.name ?? "Reporter", note: "Reporter says they are safe now" });
    setConfirm(false);
    refresh();
  };

  return (
    <div className="flex flex-wrap gap-2">
      <button onClick={share} className="inline-flex items-center gap-2 rounded-full border border-ink px-4 py-2 text-sm font-semibold">
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Link copied" : "Share with family"}
      </button>
      {!closed &&
        (confirm ? (
          <span className="inline-flex items-center gap-2 text-sm">
            Cancel this request?
            <button onClick={safe} className="rounded-full bg-ink px-3 py-2 font-semibold text-white">Yes, I&apos;m safe</button>
            <button onClick={() => setConfirm(false)} className="rounded-full px-3 py-2 font-semibold">No</button>
          </span>
        ) : (
          <button onClick={() => setConfirm(true)} className="rounded-full px-4 py-2 text-sm font-semibold text-slate hover:text-ink">
            I&apos;m safe now
          </button>
        ))}
    </div>
  );
}

const statusKey = (i: Incident) => `${i.status}|${i.messages.length}|${i.placement?.status ?? ""}`;
