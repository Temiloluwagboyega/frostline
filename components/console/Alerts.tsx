"use client";

import { CloudSnow, Thermometer, Wind } from "lucide-react";
import { describeCode } from "@/lib/cold";
import { PRIORITY_META } from "@/lib/catalog";
import { useWeather } from "@/lib/client";
import type { Shelter } from "@/lib/types";

const fmtTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) : null;

export function Alerts({ lat, lng, label, shelters }: { lat: number; lng: number; label: string; shelters: Shelter[] }) {
  const { data: w, error, loading } = useWeather(lat, lng);

  return (
    <div className="scroll-thin h-full overflow-y-auto p-4">
      <h2 className="wide text-sm font-bold text-white">Watches and warnings</h2>
      <p className="mt-0.5 text-xs text-slate">{w?.place ?? label} · select a request to see its details</p>

      {loading && !w && <p className="mt-4 text-sm text-slate">Loading conditions…</p>}
      {error && !w && <p className="mt-4 text-sm text-amber">Weather is unavailable: {error}</p>}

      {w && (
        <>
          <div className="mt-4 rounded-lg border border-night-line p-3">
            <div className="flex items-end justify-between">
              <div>
                <div className="display text-4xl text-white">{Math.round(w.current.tempC)}°</div>
                <div className="mt-1 text-xs text-slate">
                  Feels like {Math.round(w.current.feelsC)}° · {describeCode(w.current.code)}
                </div>
              </div>
              <span
                className="rounded-md px-2 py-1 text-xs font-bold"
                style={{ background: `color-mix(in srgb, ${PRIORITY_META[w.risk.level].color} 25%, transparent)`, color: "#fff" }}
              >
                {w.risk.label}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-ice">
              <span className="flex items-center gap-1"><Wind className="h-3.5 w-3.5" />{Math.round(w.current.windKph)} km/h</span>
              <span className="flex items-center gap-1"><CloudSnow className="h-3.5 w-3.5" />{w.current.snowDepthCm} cm on ground</span>
              <span className="flex items-center gap-1">
                <Thermometer className="h-3.5 w-3.5" />
                {w.frostbiteMinutes ? `Frostbite ${w.frostbiteMinutes}m` : "Low frostbite risk"}
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate">{w.risk.summary}</p>
          </div>

          <ul className="mt-4 space-y-2">
            {w.alerts.length === 0 && (
              <li className="rounded-lg border border-dashed border-night-line p-3 text-sm text-slate">
                No active watches or warnings for this area.
              </li>
            )}
            {w.alerts.map((a) => (
              <li key={a.id} className="rounded-lg border-l-4 bg-night-3/60 p-3" style={{ borderColor: /warning|emergency/i.test(a.event) ? "var(--color-rescue)" : "var(--color-amber)" }}>
                <div className="text-sm font-bold text-white">{a.event}</div>
                <p className="mt-1 text-xs leading-relaxed text-ice">{a.headline}</p>
                {(a.onset || a.ends) && (
                  <p className="mt-1 text-[11px] text-slate">
                    {fmtTime(a.onset) && `From ${fmtTime(a.onset)}`} {fmtTime(a.ends) && `until ${fmtTime(a.ends)}`}
                  </p>
                )}
                {a.instruction && <p className="mt-2 line-clamp-3 text-xs text-slate">{a.instruction}</p>}
                <p className="mt-1 text-[10px] text-slate/70">{a.source === "nws" ? "US National Weather Service" : "Raised by Frostline from the forecast"}</p>
              </li>
            ))}
          </ul>

          <h3 className="wide mt-6 text-sm font-bold text-white">Next 24 hours</h3>
          <Spark hourly={w.hourly} />
        </>
      )}

      <h3 className="wide mt-6 text-sm font-bold text-white">Shelter capacity</h3>
      <ul className="mt-2 space-y-2">
        {shelters.map((s) => {
          const pct = Math.min(100, Math.round((s.occupancy / s.capacity) * 100));
          const color = s.status === "closed" ? "var(--color-slate)" : s.status === "full" ? "var(--color-amber)" : "var(--color-thaw)";
          return (
            <li key={s.id} className="text-xs">
              <div className="flex justify-between gap-2">
                <span className="truncate text-white">{s.name}</span>
                <span className="shrink-0 text-slate">{s.status === "closed" ? "Closed" : s.capacityKnown === false ? (s.source === "fema" ? "FEMA" : "OSM") : `${s.occupancy}/${s.capacity}`}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-night-line">
                <div className="h-full" style={{ width: `${s.status === "closed" ? 0 : pct}%`, background: color }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Temperature line with snowfall bars, hour by hour. */
function Spark({ hourly }: { hourly: { time: string; tempC: number; snowfallCm: number }[] }) {
  if (!hourly.length) return null;
  const W = 300, H = 80, pad = 4;
  const temps = hourly.map((h) => h.tempC);
  const min = Math.min(...temps), max = Math.max(...temps);
  const span = Math.max(1, max - min);
  const maxSnow = Math.max(0.5, ...hourly.map((h) => h.snowfallCm));
  const x = (i: number) => pad + (i / Math.max(1, hourly.length - 1)) * (W - pad * 2);
  const y = (t: number) => pad + (1 - (t - min) / span) * (H - 30);
  const d = hourly.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(h.tempC).toFixed(1)}`).join(" ");
  return (
    <figure className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Temperature from ${Math.round(min)}° to ${Math.round(max)}° over 24 hours`}>
        {hourly.map((h, i) =>
          h.snowfallCm > 0 ? (
            <rect key={h.time} x={x(i) - 4} width={8} y={H - (h.snowfallCm / maxSnow) * 22} height={(h.snowfallCm / maxSnow) * 22} fill="var(--color-ice)" opacity={0.55} rx={1.5} />
          ) : null,
        )}
        <path d={d} fill="none" stroke="var(--color-amber)" strokeWidth={2} strokeLinejoin="round" />
      </svg>
      <figcaption className="mt-1 flex justify-between text-[11px] text-slate">
        <span>Now</span>
        <span>
          {Math.round(min)}° to {Math.round(max)}° · bars show snowfall
        </span>
        <span>+24h</span>
      </figcaption>
    </figure>
  );
}
