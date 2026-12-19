import { PRIORITY_META, STATUS_META } from "@/lib/catalog";
import type { Priority, Status } from "@/lib/types";

export function PriorityBadge({ priority, score, dark = false }: { priority: Priority; score?: number; dark?: boolean }) {
  const m = PRIORITY_META[priority];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-[var(--radius-chip)] px-2 py-0.5 text-xs font-bold"
      style={{ background: dark ? `color-mix(in srgb, ${m.color} 22%, transparent)` : `color-mix(in srgb, ${m.color} 14%, white)`, color: dark ? "#fff" : "var(--color-ink)" }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />
      {m.label}
      {score != null && <span className="opacity-70">{score}</span>}
    </span>
  );
}

export function StatusPill({ status, dark = false }: { status: Status; dark?: boolean }) {
  const tone =
    status === "resolved" ? "var(--color-thaw)" : status === "reported" ? "var(--color-rescue)" : status === "cancelled" ? "var(--color-slate)" : "var(--color-glacier)";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold ${dark ? "border-night-line text-white/90" : "border-frost bg-white text-ink"}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${status === "reported" ? "pulse-dot" : ""}`} style={{ background: tone }} />
      {STATUS_META[status].label}
    </span>
  );
}

export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-[var(--radius-panel)] border border-frost bg-white ${className}`}>{children}</section>;
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} aria-hidden />;
}
