"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { DEMO_CENTER } from "./catalog";
import type { WeatherReport } from "./types";
import { myRequests, reporterToken } from "./offline-queue";

/* ---------- Area: which place the app is looking at ---------- */

export interface Area {
  lat: number;
  lng: number;
  label: string;
  mode: "demo" | "mine";
}

interface AreaCtx {
  area: Area;
  locating: boolean;
  locError: string | null;
  useMyLocation: () => void;
  useDemo: () => void;
  /** Storm drill: swaps live weather for a clearly labelled simulated blizzard. */
  drill: boolean;
  setDrill: (on: boolean) => void;
}

const Ctx = createContext<AreaCtx | null>(null);
const DEMO: Area = { lat: DEMO_CENTER.lat, lng: DEMO_CENTER.lng, label: DEMO_CENTER.name, mode: "demo" };

export function AreaProvider({ children }: { children: React.ReactNode }) {
  const [area, setArea] = useState<Area>(DEMO);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [drill, setDrillState] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem("fl:drill") === "1") setDrillState(true);
      const saved = localStorage.getItem("fl:area");
      // Hydrate from storage after mount so server and client markup match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setArea(JSON.parse(saved));
    } catch {}
  }, []);

  const save = (a: Area) => {
    setArea(a);
    try { localStorage.setItem("fl:area", JSON.stringify(a)); } catch {}
  };

  const useMyLocation = useCallback(() => {
    setLocError(null);
    setLocating(true);
    getPosition()
      .then((p) => save({ lat: p.lat, lng: p.lng, label: "Your location", mode: "mine" }))
      .catch((e: Error) => setLocError(e.message))
      .finally(() => setLocating(false));
  }, []);

  const useDemo = useCallback(() => { setLocError(null); save(DEMO); }, []);
  const setDrill = useCallback((on: boolean) => {
    setDrillState(on);
    try { localStorage.setItem("fl:drill", on ? "1" : "0"); } catch {}
  }, []);

  return <Ctx.Provider value={{ area, locating, locError, useMyLocation, useDemo, drill, setDrill }}>{children}</Ctx.Provider>;
}

export function useArea() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useArea outside AreaProvider");
  return c;
}

export function getPosition(): Promise<{ lat: number; lng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("This browser can't share location. Place the pin on the map instead."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (err) =>
        reject(
          new Error(
            err.code === 1
              ? "Location is blocked. Allow it in your browser settings, or place the pin on the map."
              : "Couldn't get a GPS fix. Place the pin on the map instead.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  });
}

/* ---------- Data fetching ---------- */

export function usePoll<T>(url: string | null, intervalMs = 5000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const urlRef = useRef(url);
  useEffect(() => {
    urlRef.current = url;
  }, [url]);

  const refresh = useCallback(async () => {
    const u = urlRef.current;
    if (!u) return;
    try {
      const res = await fetch(u, { cache: "no-store", headers: requestHeaders(u) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
      setData(json);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!url) return;
    urlRef.current = url;
    refresh();
    if (!intervalMs) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, intervalMs);
    return () => clearInterval(t);
  }, [url, intervalMs, refresh]);

  return { data, error, loading, refresh, setData };
}

export function useWeather(lat?: number, lng?: number) {
  const drill = useContext(Ctx)?.drill ?? false;
  const url = lat != null && lng != null ? weatherUrl(lat, lng, drill) : null;
  return usePoll<WeatherReport>(url, 10 * 60_000);
}

export function weatherUrl(lat: number, lng: number, drill: boolean) {
  return `/api/weather?lat=${lat.toFixed(3)}&lng=${lng.toFixed(3)}${drill ? "&drill=1" : ""}`;
}

/** Attach this device's reporter tokens so people can see and update their own requests. */
export function requestHeaders(url: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  const one = url.match(/^\/api\/incidents\/([^/?]+)/);
  if (one) {
    const t = reporterToken(one[1]);
    return t ? { "x-reporter-token": t } : {};
  }
  if (url.startsWith("/api/incidents")) {
    const all = myRequests().map((r) => r.token).filter(Boolean);
    return all.length ? { "x-reporter-tokens": all.join(",") } : {};
  }
  return {};
}

export async function api<T = unknown>(url: string, method: string, payload?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...requestHeaders(url) },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json as T;
}

/* ---------- Small helpers ---------- */

export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export function useNow(ms = 30_000) {
  // Starts at 0 so prerendered markup is stable; the real clock is read after mount.
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, ms);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [ms]);
  return now;
}

export function useLocalState<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (s) setV(JSON.parse(s));
    } catch {}
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (ready) try { localStorage.setItem(key, JSON.stringify(v)); } catch {}
  }, [key, v, ready]);
  return [v, setV, ready] as const;
}
