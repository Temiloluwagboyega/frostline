"use client";

import { useEffect, useState } from "react";

export interface RadarFrame { time: number; path: string; kind: "past" | "nowcast" }

/** Live precipitation radar frames from RainViewer (past 2 hours + 30 min nowcast). */
export function useRadar(enabled: boolean) {
  const [host, setHost] = useState("https://tilecache.rainviewer.com");
  const [frames, setFrames] = useState<RadarFrame[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let stop = false;
    const load = () =>
      fetch("https://api.rainviewer.com/public/weather-maps.json")
        .then((r) => r.json())
        .then((j) => {
          if (stop) return;
          setHost(j.host);
          setFrames([
            ...(j.radar?.past ?? []).map((f: { time: number; path: string }) => ({ ...f, kind: "past" as const })),
            ...(j.radar?.nowcast ?? []).map((f: { time: number; path: string }) => ({ ...f, kind: "nowcast" as const })),
          ]);
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 10 * 60_000);
    return () => { stop = true; clearInterval(t); };
  }, [enabled]);
  return { host, frames };
}
