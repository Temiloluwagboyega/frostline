"use client";

import { useState } from "react";
import { BedDouble, Check, Clock, X } from "lucide-react";
import { Spinner } from "@/components/ui";
import { api, timeAgo } from "@/lib/client";
import { distanceKm, formatKm } from "@/lib/cold";
import type { Incident, Volunteer } from "@/lib/types";

/** Incident types where a night in someone's home actually helps. */
export const HOSTABLE = new Set<Incident["type"]>(["shelter_needed", "no_heat", "power_outage", "flooding"]);

/** Ranks private host homes for one request: enough beds, rules that fit, then distance. */
export function rankHosts(i: Incident, volunteers: Volunteer[]) {
  const need = Math.max(1, i.people);
  const hasKid = i.vulnerable.includes("child");
  const hasPet = i.vulnerable.includes("pet");
  const needsAccess = i.vulnerable.includes("disability") || i.vulnerable.includes("medical_device") || i.vulnerable.includes("elderly");
  return volunteers
    .filter((v) => v.host?.active)
    .map((v) => {
      const h = v.host!;
      const problems = [
        h.bedsFree < need && `${h.bedsFree} free ${h.bedsFree === 1 ? "bed" : "beds"}`,
        hasKid && !h.kidsOk && "no children",
        hasPet && !h.petsOk && "no pets",
      ].filter(Boolean) as string[];
      const fits = [hasPet && h.petsOk && "pets OK", hasKid && h.kidsOk && "children OK", needsAccess && h.accessible && "step-free"].filter(Boolean) as string[];
      const km = distanceKm(v, i);
      return { v, km, problems, fits, rank: (problems.length ? -100 : 0) + fits.length * 3 - km };
    })
    .sort((a, b) => b.rank - a.rank);
}

export function HostPlacement({ incident: i, volunteers, now, onChanged }: { incident: Incident; volunteers: Volunteer[]; now: number; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const p = i.placement;
  const live = p && (p.status === "offered" || p.status === "accepted");

  const act = async (key: string, payload: Record<string, unknown>) => {
    setBusy(key);
    setErr(null);
    try {
      await api(`/api/incidents/${i.id}`, "PATCH", payload);
      onChanged();
      setOpen(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const hosts = rankHosts(i, volunteers).slice(0, 4);

  return (
    <div className="mt-4 rounded-md border border-night-line p-3">
      <p className="flex items-center gap-2 text-xs font-bold text-white">
        <BedDouble className="h-4 w-4 text-ice" /> Host homes
        <span className="font-normal text-slate">private, responders only</span>
      </p>
      {p && (
        <p className="mt-2 flex items-center gap-1.5 text-sm">
          {p.status === "offered" && <><Clock className="h-4 w-4 text-amber" /> Waiting for <b>{p.hostName}</b> to answer</>}
          {p.status === "accepted" && <><Check className="h-4 w-4 text-thaw" /> <b>{p.hostName}</b> is hosting{p.address ? `, ${p.address}` : ""}</>}
          {p.status === "declined" && <><X className="h-4 w-4 text-slate" /> {p.hostName} can&apos;t host. Ask someone else.</>}
          {p.status === "ended" && <>Stay with {p.hostName} ended.</>}
          <span className="ml-auto text-[11px] text-slate">{timeAgo(p.at, now)}</span>
        </p>
      )}
      {p?.status === "accepted" && (
        <button disabled={!!busy} onClick={() => act("end", { action: "placement", decision: "end" })} className="mt-2 text-xs font-semibold text-slate underline hover:text-white">
          End the stay
        </button>
      )}
      {!live && (
        <>
          <button
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="mt-2 inline-flex items-center gap-2 rounded-full border border-night-line px-3 py-1.5 text-xs font-semibold text-white hover:border-ice"
          >
            {open ? "Hide hosts" : `Find a host (${hosts.filter((h) => !h.problems.length).length} fit)`}
          </button>
          {open && (
            <ul className="mt-2 space-y-1.5">
              {!hosts.length && <li className="text-xs text-slate">Nobody is offering a room right now.</li>}
              {hosts.map(({ v, km, problems, fits }) => (
                <li key={v.id} className="flex items-center gap-2 rounded-md bg-night-3/60 px-2 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">
                      {v.name} <span className="font-normal text-slate">· {formatKm(km)} · {v.host!.bedsFree}/{v.host!.beds} beds</span>
                    </span>
                    <span className={`block truncate text-[11px] ${problems.length ? "text-amber" : "text-ice"}`}>
                      {problems.length ? `Doesn't fit: ${problems.join(", ")}` : fits.length ? fits.join(", ") : "Fits this request"}
                    </span>
                  </span>
                  <button
                    disabled={!!busy || problems.length > 0}
                    onClick={() => act(`host-${v.id}`, { action: "place", volunteerId: v.id })}
                    className="shrink-0 rounded-full bg-ice px-3 py-1 text-xs font-bold text-ink hover:bg-white disabled:opacity-40"
                  >
                    {busy === `host-${v.id}` ? <Spinner className="h-3 w-3" /> : `Ask ${v.name.split(" ")[0]}`}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {err && <p className="mt-2 text-xs text-amber">{err}</p>}
    </div>
  );
}
