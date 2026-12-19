"use client";

import { INCIDENT_TYPES, PRIORITY_META } from "@/lib/catalog";
import { timeAgo } from "@/lib/client";
import type { Incident } from "@/lib/types";
import { StatusPill } from "@/components/ui";
import { isOpen, STATUS_ORDER, VulnIcons } from "./shared";

export type QueueFilter = "open" | "critical" | "unassigned" | "resolved";

const FILTERS: { id: QueueFilter; label: string; test: (i: Incident) => boolean }[] = [
  { id: "open", label: "Open", test: isOpen },
  { id: "critical", label: "Critical", test: (i) => isOpen(i) && i.priority === "critical" },
  { id: "unassigned", label: "Unassigned", test: (i) => i.status === "reported" },
  { id: "resolved", label: "Resolved", test: (i) => !isOpen(i) },
];

export function Queue({
  incidents,
  filter,
  onFilter,
  selectedId,
  onSelect,
  flash,
  now,
  loading,
  error,
}: {
  incidents: Incident[];
  filter: QueueFilter;
  onFilter: (f: QueueFilter) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  flash: Set<string>;
  now: number;
  loading: boolean;
  error: string | null;
}) {
  const active = FILTERS.find((f) => f.id === filter)!;
  const rows = incidents
    .filter(active.test)
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.score - a.score);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-baseline justify-between px-4 pt-4">
        <h2 className="wide text-sm font-bold text-white">Priority queue</h2>
        <span className="text-xs text-slate">Highest score first</span>
      </div>
      <div role="tablist" aria-label="Filter requests" className="mx-4 mt-3 grid grid-cols-4 gap-1 rounded-lg bg-night p-1">
        {FILTERS.map((f) => {
          const count = incidents.filter(f.test).length;
          const on = f.id === filter;
          return (
            <button
              key={f.id}
              role="tab"
              aria-selected={on}
              onClick={() => onFilter(f.id)}
              className={`rounded-md px-1 py-1.5 text-xs font-semibold transition-colors ${on ? "bg-night-3 text-white" : "text-slate hover:text-white"}`}
            >
              {f.label}
              <span className={`ml-1 ${f.id === "critical" && count ? "text-rescue" : "opacity-60"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      <ul className="scroll-thin mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-4" aria-label={`${active.label} requests`}>
        {error && <li className="px-2 py-3 text-sm text-amber">Couldn&apos;t refresh the queue: {error}</li>}
        {loading && !incidents.length && <li className="px-2 py-3 text-sm text-slate">Loading requests…</li>}
        {!loading && !rows.length && (
          <li className="px-2 py-6 text-sm text-slate">
            {filter === "critical" ? "No critical requests right now." : filter === "unassigned" ? "Every request has someone on it." : "Nothing here."}
          </li>
        )}
        {rows.map((i) => {
          const p = PRIORITY_META[i.priority];
          const sel = i.id === selectedId;
          const done = !isOpen(i);
          return (
            <li key={i.id}>
              <button
                onClick={() => onSelect(i.id)}
                aria-current={sel ? "true" : undefined}
                className={`group relative mb-1 flex w-full gap-3 rounded-lg px-2 py-2.5 text-left transition-colors ${
                  sel ? "bg-night-3" : "hover:bg-night-3/60"
                } ${flash.has(i.id) ? "ring-2 ring-rescue" : ""}`}
              >
                <span
                  className="display grid h-11 w-11 shrink-0 place-items-center rounded-md text-base text-white"
                  style={{ background: done ? "var(--color-night-line)" : p.color, color: i.priority === "high" && !done ? "var(--color-ink)" : "#fff" }}
                  aria-label={`${p.label} priority, score ${i.score}`}
                >
                  {i.score}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`truncate text-sm font-semibold ${done ? "text-slate" : "text-white"}`}>{INCIDENT_TYPES[i.type].short}</span>
                    <VulnIcons list={i.vulnerable} />
                    <span className="ml-auto shrink-0 text-[11px] text-slate">{timeAgo(i.createdAt, now)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate">
                    {i.ref} · {i.address ?? `${i.lat.toFixed(3)}, ${i.lng.toFixed(3)}`}
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <StatusPill status={i.status} dark />
                    {i.assignee ? (
                      <span className="truncate text-[11px] text-ice">{i.assignee.name}</span>
                    ) : (
                      <span className="text-[11px] font-semibold text-rescue">Needs a unit</span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
