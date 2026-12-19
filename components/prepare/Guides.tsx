import { AlertTriangle, ChevronDown } from "lucide-react";
import { GUIDES } from "@/lib/prepare-content";

export function Guides() {
  return (
    <div className="divide-y divide-frost border-y border-frost">
      {GUIDES.map((g) => (
        <details key={g.id} id={`guide-${g.id}`} className="group">
          <summary className="flex cursor-pointer list-none items-start gap-4 py-4 [&::-webkit-details-marker]:hidden">
            <span className="flex-1">
              <span className="wide block text-lg font-bold">{g.title}</span>
              <span className="mt-0.5 block text-sm text-slate">{g.summary}</span>
            </span>
            <ChevronDown className="mt-1 h-5 w-5 shrink-0 text-slate transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="pb-6">
            {g.danger && (
              <p className="mb-4 flex gap-2 rounded-[var(--radius-chip)] border-l-4 border-rescue bg-rescue/8 p-3 text-sm font-semibold">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rescue" aria-hidden />
                {g.danger}
              </p>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              {g.blocks.map((b) => (
                <div key={b.heading} className={b.points.length > 4 ? "sm:col-span-2" : ""}>
                  <h4 className="font-bold">{b.heading}</h4>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {b.points.map((p) => (
                      <li key={p} className="flex gap-2">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-glacier" aria-hidden />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
