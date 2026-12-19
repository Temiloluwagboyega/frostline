"use client";

import { CloudSnow } from "lucide-react";
import { useArea } from "@/lib/client";

/** Always-visible reminder that the weather on screen is simulated. */
export function DrillBar() {
  const { drill, setDrill } = useArea();
  if (!drill) return null;
  return (
    <div role="status" className="relative z-[1200] flex items-center justify-center gap-3 bg-amber px-4 py-1.5 text-sm font-semibold text-ink print:hidden">
      <CloudSnow className="h-4 w-4" />
      <span>Storm drill is on. Weather and warnings are simulated.</span>
      <button onClick={() => setDrill(false)} className="rounded-full bg-ink px-3 py-0.5 text-xs font-bold text-white">
        End drill
      </button>
    </div>
  );
}

export function DrillToggle({ dark = false }: { dark?: boolean }) {
  const { drill, setDrill } = useArea();
  return (
    <button
      onClick={() => setDrill(!drill)}
      aria-pressed={drill}
      title="Simulate a blizzard for training and demos"
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
        drill ? "border-amber bg-amber text-ink" : dark ? "border-night-line text-white/80 hover:text-white" : "border-frost text-slate hover:text-ink"
      }`}
    >
      <CloudSnow className="h-3.5 w-3.5" />
      {drill ? "Drill running" : "Run storm drill"}
    </button>
  );
}
