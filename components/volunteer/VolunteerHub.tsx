"use client";

import { useMemo, useState } from "react";
import { Check, HeartHandshake, LocateFixed, MapPin, MessageSquare, ShieldAlert, Users } from "lucide-react";
import { Panel, PriorityBadge, Spinner, StatusPill } from "@/components/ui";
import { INCIDENT_TYPES, SKILLS, VULNERABILITIES } from "@/lib/catalog";
import { api, getPosition, timeAgo, useArea, useLocalState, useNow, usePoll } from "@/lib/client";
import { distanceKm, formatKm } from "@/lib/cold";
import type { Incident, Skill, Volunteer } from "@/lib/types";

const SKILL_REASON: Record<Skill, string> = {
  four_wheel_drive: "You have a 4x4",
  first_aid: "You're first aid trained",
  snow_clearing: "You can clear snow",
  spare_room: "You have a spare warm room",
  generator: "You have a generator or heater",
  supplies: "You can bring supplies",
  translation: "You speak another language",
};

export function VolunteerHub() {
  const [me, setMe, ready] = useLocalState<Volunteer | null>("fl:volunteer", null);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="display text-4xl sm:text-5xl">Help a neighbour</h1>
      <p className="mt-3 max-w-prose text-slate">
        Responders handle life-threatening calls. Everything else, like a lift to a warming centre, a delivery of formula or a
        cleared driveway, can be done by people nearby.
      </p>
      {!ready ? (
        <div className="mt-8 flex items-center gap-2 text-slate">
          <Spinner /> Loading
        </div>
      ) : me ? (
        <Board me={me} setMe={setMe} />
      ) : (
        <SignUp onDone={setMe} />
      )}
    </div>
  );
}

/* ---------------- Sign-up ---------------- */

function SignUp({ onDone }: { onDone: (v: Volunteer) => void }) {
  const { area } = useArea();
  const [name, setName] = useState("");
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loc, setLoc] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const toggle = (s: Skill) => setSkills((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]));

  const locate = async () => {
    setLocBusy(true);
    setErr(null);
    try {
      const p = await getPosition();
      setLoc({ lat: p.lat, lng: p.lng, label: "Your current location" });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLocBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { volunteer } = await api<{ volunteer: Volunteer }>("/api/volunteers", "POST", { name, skills, lat: loc?.lat, lng: loc?.lng });
      onDone(volunteer);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel className="mt-8 max-w-2xl p-5 sm:p-6">
      <form onSubmit={submit}>
        <h2 className="wide text-2xl font-bold">Sign up in a minute</h2>
        <p className="mt-1 text-sm text-slate">We only show your first name to the person you help.</p>

        <label className="mt-5 block text-sm font-semibold">
          First name
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-[var(--radius-chip)] border border-frost bg-white px-3 py-2 text-base"
            placeholder="Sam"
            autoComplete="given-name"
          />
        </label>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">How can you help?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {(Object.keys(SKILLS) as Skill[]).map((s) => {
              const on = skills.includes(s);
              return (
                <button
                  type="button"
                  key={s}
                  aria-pressed={on}
                  onClick={() => toggle(s)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ${
                    on ? "bg-ink text-white" : "border border-frost bg-white text-ink hover:border-ink"
                  }`}
                >
                  {on && <Check className="h-4 w-4" />}
                  {SKILLS[s].label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">Where are you?</legend>
          <p className="text-xs text-slate">Used to match requests near you. Rounded on the map for others.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={locate}
              disabled={locBusy}
              className="inline-flex items-center gap-1.5 rounded-full border border-frost bg-white px-3.5 py-2 text-sm font-semibold hover:border-ink disabled:opacity-60"
            >
              {locBusy ? <Spinner className="h-3.5 w-3.5" /> : <LocateFixed className="h-4 w-4" />} Use my location
            </button>
            <button
              type="button"
              onClick={() => setLoc({ lat: area.lat, lng: area.lng, label: area.label })}
              className="inline-flex items-center gap-1.5 rounded-full border border-frost bg-white px-3.5 py-2 text-sm font-semibold hover:border-ink"
            >
              <MapPin className="h-4 w-4" /> Use {area.label}
            </button>
          </div>
          {loc && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-thaw">
              <Check className="h-4 w-4" /> {loc.label}
            </p>
          )}
        </fieldset>

        {err && <p className="mt-4 text-sm text-rescue-dark">{err}</p>}
        <button
          disabled={busy}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-bold text-white disabled:opacity-60"
        >
          {busy ? <Spinner /> : <HeartHandshake className="h-5 w-5" />} Start volunteering
        </button>
      </form>
    </Panel>
  );
}

/* ---------------- Task board ---------------- */

function Board({ me, setMe }: { me: Volunteer; setMe: (v: Volunteer | null) => void }) {
  const { data, loading, error, refresh } = usePoll<{ incidents: Incident[] }>("/api/incidents", 5000);
  const [toggling, setToggling] = useState(false);
  const now = useNow(30_000);

  const { mine, open, critical } = useMemo(() => {
    const all = data?.incidents ?? [];
    const isMine = (i: Incident) => i.assignee?.kind === "volunteer" && i.assignee.name === me.name;
    const mine = all.filter((i) => isMine(i) && i.status !== "resolved" && i.status !== "cancelled");
    const critical = all.filter((i) => i.priority === "critical" && i.volunteerOk && !["resolved", "cancelled"].includes(i.status)).length;
    const open = all
      .filter(
        (i) =>
          i.volunteerOk &&
          i.priority !== "critical" &&
          !isMine(i) &&
          (i.status === "reported" || (i.status === "assigned" && !i.assignee)),
      )
      .map((i) => {
        const matches = me.skills.filter((s) => SKILLS[s].helps.includes(i.type));
        const km = distanceKm(me, i);
        return { i, matches, km, rank: matches.length * 10 - km + (i.priority === "high" ? 4 : 0) };
      })
      .sort((a, b) => b.rank - a.rank);
    return { mine, open, critical };
  }, [data, me]);

  const setAvailable = async (available: boolean) => {
    setToggling(true);
    try {
      const { volunteer } = await api<{ volunteer: Volunteer }>("/api/volunteers", "PATCH", { id: me.id, available });
      setMe(volunteer);
    } catch {
      setMe({ ...me, available });
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        {mine.length > 0 && (
          <section className="mb-8">
            <h2 className="wide text-xl font-bold">Your active tasks</h2>
            <div className="mt-3 space-y-3">
              {mine.map((i) => (
                <ActiveTask key={i.id} incident={i} me={me} setMe={setMe} now={now} onChanged={refresh} />
              ))}
            </div>
          </section>
        )}

        <div className="flex items-baseline justify-between gap-3">
          <h2 className="wide text-xl font-bold">Requests you can help with</h2>
          <span className="text-sm text-slate">{open.length} open</span>
        </div>
        {critical > 0 && (
          <p className="mt-2 flex items-center gap-2 text-sm text-slate">
            <ShieldAlert className="h-4 w-4 text-rescue" />
            {critical} critical {critical === 1 ? "request is" : "requests are"} left to trained responders.
          </p>
        )}
        {error && !data && <p className="mt-3 text-sm text-rescue-dark">Couldn&apos;t load requests: {error}</p>}

        <Panel className="mt-3 overflow-hidden">
          {loading && !data ? (
            <div className="flex items-center gap-2 p-5 text-slate">
              <Spinner /> Finding requests near you
            </div>
          ) : open.length === 0 ? (
            <div className="p-5">
              <p className="font-semibold">No open requests right now.</p>
              <p className="text-sm text-slate">Keep this page open. New requests appear here within seconds.</p>
            </div>
          ) : (
            <ul className="divide-y divide-frost">
              {open.map(({ i, matches, km }) => (
                <OpenRequest key={i.id} incident={i} matches={matches} km={km} me={me} now={now} disabled={!me.available} onChanged={refresh} />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <aside className="space-y-4">
        <Panel className="p-4">
          <p className="text-sm text-slate">Signed in as</p>
          <p className="text-xl font-bold">{me.name}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {me.skills.map((s) => (
              <li key={s} className="rounded-[var(--radius-chip)] bg-frost px-2 py-0.5">
                {SKILLS[s].label}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-frost pt-4">
            <div>
              <p className="font-semibold">{me.available ? "Available" : "Not available"}</p>
              <p className="text-xs text-slate">{me.available ? "You can take new requests" : "Turn on to take requests"}</p>
            </div>
            <button
              role="switch"
              aria-checked={me.available}
              aria-label="Available to help"
              disabled={toggling}
              onClick={() => setAvailable(!me.available)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${me.available ? "bg-thaw" : "bg-slate/40"}`}
            >
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left] ${me.available ? "left-6" : "left-1"}`} />
            </button>
          </div>
          <div className="mt-4 flex items-end gap-2 border-t border-frost pt-4">
            <span className="display text-4xl">{me.tasksDone}</span>
            <span className="pb-1 text-sm text-slate">{me.tasksDone === 1 ? "person helped" : "people helped"}</span>
          </div>
          <button onClick={() => setMe(null)} className="mt-4 text-xs font-semibold text-slate underline hover:text-ink">
            Sign out on this device
          </button>
        </Panel>

        <section className="rounded-[var(--radius-panel)] bg-ink p-4 text-white">
          <h3 className="flex items-center gap-2 font-bold">
            <ShieldAlert className="h-4 w-4 text-amber" /> Stay safe while helping
          </h3>
          <ul className="mt-2 space-y-2 text-sm text-white/80">
            <li>Never enter a home where a carbon monoxide alarm is sounding. Call responders.</li>
            <li>Don&apos;t drive in a whiteout. Wait, or hand the task back.</li>
            <li>If someone is confused, unconscious or badly hurt, leave it to responders and call your emergency number.</li>
            <li>Tell someone where you&apos;re going and keep your phone charged.</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}

function Facts({ incident: i, km }: { incident: Incident; km: number }) {
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate">
      <span className="inline-flex items-center gap-1">
        <MapPin className="h-3.5 w-3.5" /> {formatKm(km)}
        {i.address ? `, ${i.address}` : ""}
      </span>
      {i.people > 0 && (
        <span className="inline-flex items-center gap-1">
          <Users className="h-3.5 w-3.5" /> {i.people} {i.people === 1 ? "person" : "people"}
        </span>
      )}
      {i.vulnerable.map((v) => (
        <span key={v} className="rounded-[var(--radius-chip)] bg-amber/15 px-1.5 text-xs font-semibold text-ink">
          {VULNERABILITIES[v].label}
        </span>
      ))}
    </p>
  );
}

function OpenRequest({
  incident: i,
  matches,
  km,
  me,
  now,
  disabled,
  onChanged,
}: {
  incident: Incident;
  matches: Skill[];
  km: number;
  me: Volunteer;
  now: number;
  disabled: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const take = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/incidents/${i.id}`, "PATCH", {
        action: "assign",
        kind: "volunteer",
        name: me.name,
        unit: "Volunteer",
        etaMinutes: Math.max(5, Math.round(km * 3 + 5)),
      });
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg font-bold">{INCIDENT_TYPES[i.type].short}</span>
        <PriorityBadge priority={i.priority} />
        <span className="ml-auto text-xs text-slate">{timeAgo(i.createdAt, now)}</span>
      </div>
      <Facts incident={i} km={km} />
      {i.description && <p className="mt-2 max-w-prose">{i.description}</p>}
      {matches.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {matches.map((s) => (
            <span key={s} className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-thaw/10 px-2 py-0.5 font-semibold text-thaw">
              <Check className="h-3 w-3" /> {SKILL_REASON[s]}
            </span>
          ))}
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        <button
          onClick={take}
          disabled={busy || disabled}
          className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? <Spinner className="h-3.5 w-3.5" /> : <HeartHandshake className="h-4 w-4" />} I&apos;ll take this
        </button>
        {disabled && <span className="text-xs text-slate">Set yourself as available first.</span>}
      </div>
      {err && <p className="mt-2 text-sm text-rescue-dark">{err}</p>}
    </li>
  );
}

function ActiveTask({
  incident: i,
  me,
  setMe,
  now,
  onChanged,
}: {
  incident: Incident;
  me: Volunteer;
  setMe: (v: Volunteer) => void;
  now: number;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const km = distanceKm(me, i);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const status = (s: "en_route" | "on_scene" | "resolved", note: string) =>
    run(async () => {
      await api(`/api/incidents/${i.id}`, "PATCH", { action: "status", status: s, by: me.name, note });
      if (s === "resolved") {
        const { volunteer } = await api<{ volunteer: Volunteer }>("/api/volunteers", "PATCH", { id: me.id, completed: true, available: true });
        setMe(volunteer);
      }
    });

  const steps: { s: "en_route" | "on_scene" | "resolved"; label: string; note: string }[] = [
    { s: "en_route", label: "On my way", note: `${me.name} is on the way` },
    { s: "on_scene", label: "Arrived", note: `${me.name} has arrived` },
    { s: "resolved", label: "Done", note: `${me.name} finished helping` },
  ];
  const order = ["assigned", "en_route", "on_scene", "resolved"];
  const current = order.indexOf(i.status);

  return (
    <Panel className="border-ink p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg font-bold">{INCIDENT_TYPES[i.type].short}</span>
        <StatusPill status={i.status} />
        <span className="ml-auto text-xs text-slate">{i.ref}</span>
      </div>
      <Facts incident={i} km={km} />
      {i.description && <p className="mt-2 max-w-prose">{i.description}</p>}
      {i.name && (
        <p className="mt-1 text-sm text-slate">
          Requested by <b className="text-ink">{i.name}</b>
          {i.phone && (
            <>
              {" "}
              <a className="font-semibold text-glacier underline" href={`tel:${i.phone}`}>
                {i.phone}
              </a>
            </>
          )}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {steps.map((st, idx) => {
          const done = current >= idx + 1;
          const next = current === idx;
          return (
            <button
              key={st.s}
              disabled={busy || !next}
              onClick={() => status(st.s, st.note)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold ${
                done ? "bg-thaw/15 text-thaw" : next ? (st.s === "resolved" ? "bg-thaw text-white" : "bg-ink text-white") : "border border-frost text-slate"
              } disabled:cursor-default`}
            >
              {done && <Check className="h-4 w-4" />}
              {st.label}
            </button>
          );
        })}
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-glacier underline"
        >
          Directions
        </a>
        {busy && <Spinner className="h-3.5 w-3.5 text-slate" />}
      </div>

      {i.messages.length > 0 && (
        <ul className="mt-4 space-y-1.5 border-t border-frost pt-3 text-sm">
          {i.messages.slice(-4).map((m, k) => (
            <li key={k}>
              <b>{m.from === "reporter" ? i.name ?? "Requester" : m.name ?? m.from}:</b> {m.text}{" "}
              <span className="text-xs text-slate">{timeAgo(m.at, now)}</span>
            </li>
          ))}
        </ul>
      )}

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!msg.trim()) return;
          run(async () => {
            await api(`/api/incidents/${i.id}`, "PATCH", { action: "message", from: "volunteer", name: me.name, text: msg });
            setMsg("");
          });
        }}
      >
        <label className="sr-only" htmlFor={`msg-${i.id}`}>
          Message the person you&apos;re helping
        </label>
        <input
          id={`msg-${i.id}`}
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          placeholder="Message them, e.g. ‘Blue truck, 10 minutes away’"
          className="min-w-0 flex-1 rounded-full border border-frost bg-white px-4 py-2 text-sm"
        />
        <button disabled={busy || !msg.trim()} className="inline-flex items-center gap-1.5 rounded-full border border-ink px-4 py-2 text-sm font-bold disabled:opacity-40">
          <MessageSquare className="h-4 w-4" /> Send
        </button>
      </form>
      {err && <p className="mt-2 text-sm text-rescue-dark">{err}</p>}
    </Panel>
  );
}
