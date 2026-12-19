"use client";

import { useState } from "react";
import { Check, Phone, Send, Users, X } from "lucide-react";
import { INCIDENT_TYPES, PRIORITY_META, SKILLS, STATUS_FLOW, STATUS_META, VULNERABILITIES } from "@/lib/catalog";
import { api, timeAgo } from "@/lib/client";
import { distanceKm, formatKm } from "@/lib/cold";
import type { Incident, Status, Volunteer } from "@/lib/types";
import { PriorityBadge, Spinner, StatusPill } from "@/components/ui";
import { isOpen, type Unit } from "./shared";
import { HOSTABLE, HostPlacement } from "./HostPlacement";

export function Detail({
  incident: i,
  unit,
  volunteers,
  now,
  onChanged,
  onClose,
}: {
  incident: Incident;
  unit: Unit;
  volunteers: Volunteer[];
  now: number;
  onChanged: () => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [eta, setEta] = useState(10);
  const [text, setText] = useState("");
  const [showVols, setShowVols] = useState(false);

  const act = async (key: string, payload: Record<string, unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await api(`/api/incidents/${i.id}`, "PATCH", payload);
      onChanged();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const mine = i.assignee?.kind === "responder" && i.assignee.name === unit.name;
  const step = STATUS_FLOW.indexOf(i.status as Status);
  const meta = PRIORITY_META[i.priority];

  const helpers = INCIDENT_TYPES[i.type];
  const ranked = volunteers
    .filter((v) => v.available)
    .map((v) => {
      const matches = v.skills.filter((s) => SKILLS[s].helps.includes(i.type));
      const km = distanceKm(v, i);
      return { v, matches, km, rank: matches.length * 10 - km };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 4);

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <div className="sticky top-0 z-10 border-b border-night-line bg-night-2/95 px-4 py-3 backdrop-blur">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge priority={i.priority} score={i.score} dark />
              <StatusPill status={i.status} dark />
            </div>
            <h2 className="display mt-2 text-xl text-white">{helpers.label}</h2>
            <p className="mt-1 text-xs text-slate">
              {i.ref} · reported {timeAgo(i.createdAt, now)} · {i.address ?? `${i.lat.toFixed(4)}, ${i.lng.toFixed(4)}`}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-slate hover:bg-night-3 hover:text-white" aria-label="Close details">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-5 p-4">
        {i.description && <p className="rounded-lg bg-night-3/60 p-3 text-sm leading-relaxed text-white">“{i.description}”</p>}

        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <dt className="text-slate">People</dt>
          <dd className="text-white">{i.people}</dd>
          <dt className="text-slate">Where</dt>
          <dd className="text-white">{i.outdoors ? "Outdoors or in a vehicle" : "Indoors"}</dd>
          <dt className="text-slate">Heat</dt>
          <dd className={i.hasHeat ? "text-white" : "font-semibold text-amber"}>{i.hasHeat ? "Has heat" : "No heat"}</dd>
          {i.vulnerable.length > 0 && (
            <>
              <dt className="text-slate">At risk</dt>
              <dd className="text-white">{i.vulnerable.map((v) => VULNERABILITIES[v].label).join(", ")}</dd>
            </>
          )}
          {(i.name || i.phone) && (
            <>
              <dt className="text-slate">Contact</dt>
              <dd className="text-white">
                {i.name}
                {i.phone && (
                  <a href={`tel:${i.phone}`} className="ml-2 inline-flex items-center gap-1 text-ice underline">
                    <Phone className="h-3 w-3" />
                    {i.phone}
                  </a>
                )}
              </dd>
            </>
          )}
        </dl>

        {i.weather && (
          <div className="grid grid-cols-4 gap-px overflow-hidden rounded-lg bg-night-line text-center">
            {[
              ["Temp", `${Math.round(i.weather.tempC)}°`],
              ["Wind chill", `${Math.round(i.weather.windChillC)}°`],
              ["Wind", `${Math.round(i.weather.windKph)} km/h`],
              ["Snow/hr", `${i.weather.snowfallCm} cm`],
            ].map(([k, v]) => (
              <div key={k} className="bg-night-2 px-1 py-2">
                <div className="text-sm font-bold text-white">{v}</div>
                <div className="text-[10px] text-slate">{k}</div>
              </div>
            ))}
          </div>
        )}

        <section aria-labelledby="why">
          <h3 id="why" className="wide text-sm font-bold text-white">
            Why it scored {i.score}
          </h3>
          <div className="mt-2 h-1.5 overflow-hidden rounded bg-night-line" aria-hidden>
            <div className="h-full" style={{ width: `${i.score}%`, background: meta.color }} />
          </div>
          <ul className="mt-2 space-y-1">
            {i.reasons.map((r) => (
              <li key={r} className="flex gap-2 text-xs text-ice">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ice" />
                {r}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate">Rule-based and fully visible, so you can overrule it with confidence.</p>
        </section>

        {/* Response actions */}
        {isOpen(i) && (
          <section aria-labelledby="respond" className="rounded-lg border border-night-line p-3">
            <h3 id="respond" className="wide text-sm font-bold text-white">
              Response
            </h3>
            {i.assignee ? (
              <p className="mt-1 text-xs text-ice">
                {i.assignee.kind === "volunteer" ? "Volunteer" : "Unit"} {i.assignee.name}
                {i.assignee.unit ? ` (${i.assignee.unit})` : ""}
                {i.assignee.etaMinutes ? `, about ${i.assignee.etaMinutes} min away` : ""}
              </p>
            ) : (
              <p className="mt-1 text-xs font-semibold text-rescue">Nobody is on this yet.</p>
            )}

            {!mine && (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="text-[11px] text-slate">
                  Minutes away
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={eta}
                    onChange={(e) => setEta(Number(e.target.value))}
                    className="mt-1 block w-20 rounded-md border border-night-line bg-night px-2 py-1.5 text-sm text-white"
                  />
                </label>
                <button
                  onClick={() => act("assign", { action: "assign", kind: "responder", name: unit.name, unit: unit.service, etaMinutes: eta })}
                  disabled={!!busy}
                  className="inline-flex items-center gap-2 rounded-full bg-rescue px-4 py-2 text-sm font-bold text-white hover:bg-rescue-dark disabled:opacity-60"
                >
                  {busy === "assign" ? <Spinner /> : <Check className="h-4 w-4" />}
                  {i.assignee ? `Take over as ${unit.name}` : `Assign to ${unit.name}`}
                </button>
              </div>
            )}

            <ol className="mt-4 grid grid-cols-5 gap-1" aria-label="Status">
              {STATUS_FLOW.map((s, idx) => {
                const done = idx <= step;
                const next = idx === step + 1;
                return (
                  <li key={s}>
                    <button
                      onClick={() => act(s, { action: "status", status: s, by: unit.name })}
                      disabled={idx <= step || !!busy}
                      aria-current={idx === step ? "step" : undefined}
                      className={`flex h-full w-full flex-col items-center gap-1 rounded-md px-1 py-2 text-[11px] font-semibold leading-tight transition-colors ${
                        done ? "bg-night-3 text-white" : next ? "border border-ice text-white hover:bg-night-3" : "border border-night-line text-slate hover:text-white"
                      } disabled:cursor-default`}
                    >
                      <span className={`h-2 w-2 rounded-full ${done ? "bg-thaw" : next ? "bg-ice" : "bg-night-line"}`} />
                      {busy === s ? <Spinner className="h-3 w-3" /> : STATUS_META[s].label}
                    </button>
                  </li>
                );
              })}
            </ol>

            {helpers.volunteerFriendly && i.volunteerOk ? (
              <div className="mt-4">
                <button
                  onClick={() => setShowVols((v) => !v)}
                  aria-expanded={showVols}
                  className="inline-flex items-center gap-2 rounded-full border border-night-line px-3 py-1.5 text-xs font-semibold text-white hover:border-ice"
                >
                  <Users className="h-3.5 w-3.5" />
                  {showVols ? "Hide volunteers" : "Suggest a volunteer"}
                </button>
                {showVols && (
                  <ul className="mt-2 space-y-1.5">
                    {!ranked.length && <li className="text-xs text-slate">No volunteers are free right now.</li>}
                    {ranked.map(({ v, matches, km }) => (
                      <li key={v.id} className="flex items-center gap-2 rounded-md bg-night-3/60 px-2 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-white">
                            {v.name} <span className="font-normal text-slate">· {formatKm(km)} · {v.tasksDone} helped</span>
                          </span>
                          <span className="block truncate text-[11px] text-ice">
                            {matches.length ? matches.map((s) => SKILLS[s].label).join(", ") : "No matching skills, but nearby"}
                          </span>
                        </span>
                        <button
                          onClick={async () => {
                            if (await act(`vol-${v.id}`, { action: "assign", kind: "volunteer", name: v.name, etaMinutes: Math.max(5, Math.round(km * 4)) })) setShowVols(false);
                          }}
                          disabled={!!busy}
                          className="shrink-0 rounded-full bg-ice px-3 py-1 text-xs font-bold text-ink hover:bg-white disabled:opacity-60"
                        >
                          {busy === `vol-${v.id}` ? <Spinner className="h-3 w-3" /> : `Send ${v.name.split(" ")[0]}`}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="mt-4 text-[11px] text-slate">Needs trained responders. Not offered to volunteers.</p>
            )}

            {(HOSTABLE.has(i.type) || i.placement) && <HostPlacement incident={i} volunteers={volunteers} now={now} onChanged={onChanged} />}

            {error && (
              <p role="alert" className="mt-3 text-xs text-amber">
                {error}
              </p>
            )}
          </section>
        )}

        <section aria-labelledby="msgs">
          <h3 id="msgs" className="wide text-sm font-bold text-white">
            Messages with the reporter
          </h3>
          <ul className="mt-2 space-y-2">
            {!i.messages.length && <li className="text-xs text-slate">No messages yet. A short update calms people down.</li>}
            {i.messages.map((m, idx) => {
              const ours = m.from !== "reporter";
              return (
                <li key={idx} className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${ours ? "ml-auto bg-glacier text-white" : "bg-night-3 text-white"}`}>
                  <span className="block text-[10px] opacity-75">
                    {m.name ?? (m.from === "reporter" ? "Reporter" : m.from)} · {timeAgo(m.at, now)}
                  </span>
                  {m.text}
                </li>
              );
            })}
          </ul>
          <form
            className="mt-2 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!text.trim()) return;
              if (await act("msg", { action: "message", from: "responder", name: unit.name, text })) setText("");
            }}
          >
            <label className="sr-only" htmlFor="msg">
              Message to reporter
            </label>
            <input
              id="msg"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. Crew is 5 minutes out, keep the hazard lights on"
              className="min-w-0 flex-1 rounded-full border border-night-line bg-night px-3 py-2 text-sm text-white placeholder:text-slate"
            />
            <button
              type="submit"
              disabled={!!busy || !text.trim()}
              className="grid h-9 w-9 place-items-center rounded-full bg-glacier text-white disabled:opacity-50"
              aria-label="Send message"
            >
              {busy === "msg" ? <Spinner /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        </section>

        <section aria-labelledby="tl">
          <h3 id="tl" className="wide text-sm font-bold text-white">
            Timeline
          </h3>
          <ol className="mt-2 border-l border-night-line pl-4">
            {[...i.timeline].reverse().map((t, idx) => (
              <li key={idx} className="relative pb-3 text-xs">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-night-2 bg-ice" />
                <span className="text-white">{t.note}</span>
                <span className="block text-[11px] text-slate">
                  {t.by} · {new Date(t.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
