"use client";

import type { Incident, Shelter, Volunteer } from "@/lib/types";
import { isOpen, minutesToAssign } from "./shared";

export function Kpis({ incidents, volunteers, shelters }: { incidents: Incident[]; volunteers: Volunteer[]; shelters: Shelter[] }) {
  const open = incidents.filter(isOpen);
  const critical = open.filter((i) => i.priority === "critical").length;
  const unassigned = incidents.filter((i) => i.status === "reported").length;
  const waits = incidents.map(minutesToAssign).filter((m): m is number => m !== null);
  const avg = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null;
  const vols = volunteers.filter((v) => v.available).length;
  const free = shelters.filter((s) => s.status === "open" && s.capacityKnown !== false).reduce((n, s) => n + Math.max(0, s.capacity - s.occupancy), 0);

  const items: { label: string; value: string | number; tone?: string; hint: string }[] = [
    { label: "Open requests", value: open.length, hint: "Not yet resolved" },
    { label: "Critical", value: critical, tone: critical ? "var(--color-rescue)" : undefined, hint: "Score 80 or more" },
    { label: "Waiting for a unit", value: unassigned, tone: unassigned ? "var(--color-amber)" : undefined, hint: "Nobody assigned yet" },
    { label: "Avg time to assign", value: avg === null ? "–" : `${avg}m`, hint: "From report to first unit" },
    { label: "Volunteers ready", value: vols, hint: `${volunteers.length} signed up` },
    { label: "Warm spaces free", value: free, tone: "var(--color-thaw)", hint: "Across open shelters" },
  ];

  return (
    <dl className="grid grid-cols-3 border-b border-night-line md:grid-cols-3 xl:grid-cols-6">
      {items.map((k, idx) => (
        <div key={k.label} className={`px-4 py-3 ${idx ? "border-l border-night-line" : ""} max-md:[&:nth-child(4)]:border-l-0 max-md:[&:nth-child(n+4)]:border-t max-md:border-night-line`}>
          <dt className="text-[11px] font-semibold text-slate">{k.label}</dt>
          <dd className="display mt-1 text-[clamp(1.4rem,2.2vw,1.9rem)] leading-none text-white" style={k.tone ? { color: k.tone } : undefined}>
            {k.value}
          </dd>
          <dd className="mt-1 text-[11px] text-slate/80">{k.hint}</dd>
        </div>
      ))}
    </dl>
  );
}
