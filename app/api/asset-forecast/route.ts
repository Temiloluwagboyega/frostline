import type { NextRequest } from "next/server";
import { windChill } from "@/lib/cold";
import type { AssetForecast, HazardForecast, HazardKey, Level } from "@/components/weather/types";

interface Hour {
  time: string;
  tempC: number;
  windKph: number;
  gustKph: number;
  snowCm: number;
  rainMm: number;
  visibilityM: number;
  code: number;
}

const cache = new Map<string, { at: number; data: AssetForecast }>();
const TTL = 10 * 60_000;

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  const drill = req.nextUrl.searchParams.get("drill") === "1";
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return Response.json({ error: "Pass lat and lng as numbers." }, { status: 400 });
  }
  const key = `${lat.toFixed(3)},${lng.toFixed(3)},${drill ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return Response.json(hit.data);

  try {
    const hours = drill ? drillHours(lat, lng) : await liveHours(lat, lng);
    const data = assess(lat, lng, hours, drill);
    cache.set(key, { at: Date.now(), data });
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    return Response.json(data);
  } catch (err) {
    return Response.json({ error: `Forecast unavailable: ${(err as Error).message}` }, { status: 502 });
  }
}

async function liveHours(lat: number, lng: number): Promise<Hour[]> {
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    hourly: "temperature_2m,wind_speed_10m,wind_gusts_10m,snowfall,rain,visibility,weather_code",
    forecast_hours: "24",
    timezone: "auto",
  }).toString();
  const res = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`forecast ${res.status}`);
  const j = await res.json();
  const h = j.hourly;
  return (h.time as string[]).map((time, i) => ({
    time,
    tempC: h.temperature_2m[i] ?? 0,
    windKph: h.wind_speed_10m[i] ?? 0,
    gustKph: h.wind_gusts_10m[i] ?? 0,
    snowCm: h.snowfall[i] ?? 0,
    rainMm: h.rain[i] ?? 0,
    visibilityM: h.visibility[i] ?? 20000,
    code: h.weather_code[i] ?? 0,
  }));
}

/** A lake-effect blizzard with a freezing-rain edge, so the drill shows every hazard. */
function drillHours(lat: number, lng: number): Hour[] {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  // Small per-location offset so assets don't all look identical.
  const jitter = (Math.abs(Math.sin(lat * 12.9898 + lng * 78.233)) * 43758.5453) % 1;
  return Array.from({ length: 24 }, (_, i) => {
    const storm = Math.max(0, Math.sin(((i + 2 + jitter * 3) / 20) * Math.PI));
    const iceEdge = i >= 3 + Math.round(jitter * 2) && i <= 5 + Math.round(jitter * 2);
    return {
      time: new Date(start.getTime() + i * 3600_000).toISOString().slice(0, 16),
      tempC: Math.round((-14 - 6 * storm + (iceEdge ? 13 : 0)) * 10) / 10,
      windKph: Math.round(30 + storm * 34 + jitter * 6),
      gustKph: Math.round(48 + storm * 44 + jitter * 8),
      snowCm: iceEdge ? 0 : Math.round(storm * (2.7 + jitter * 1.4) * 10) / 10,
      rainMm: iceEdge ? 1.4 : 0,
      visibilityM: Math.round(9000 - storm * 8800),
      code: iceEdge ? 67 : storm > 0.6 ? 75 : storm > 0.2 ? 73 : 3,
    };
  });
}

const RANK: Record<Level, number> = { ok: 0, watch: 1, danger: 2 };
const worstOf = (ls: Level[]): Level => ls.reduce<Level>((w, l) => (RANK[l] > RANK[w] ? l : w), "ok");

function assess(lat: number, lng: number, hours: Hour[], drill: boolean): AssetForecast {
  const lvl = (v: number, watch: number, danger: number, below = false): Level =>
    below ? (v < danger ? "danger" : v < watch ? "watch" : "ok") : v >= danger ? "danger" : v >= watch ? "watch" : "ok";

  const defs: { key: HazardKey; label: string; level: (h: Hour) => Level; value: (h: Hour) => number; fmt: (v: number) => string; lowIsBad?: boolean }[] = [
    {
      key: "ice",
      label: "Ice accretion",
      level: (h) => ([56, 57, 66, 67].includes(h.code) ? "danger" : h.rainMm > 0 && h.tempC <= 0 ? "danger" : h.rainMm > 0 && h.tempC <= 2 ? "watch" : "ok"),
      value: (h) => ([56, 57, 66, 67].includes(h.code) || (h.rainMm > 0 && h.tempC <= 0) ? 1 : 0),
      fmt: (v) => (v ? "Freezing rain likely" : "No freezing rain"),
    },
    {
      key: "temp",
      label: "Air temperature",
      level: (h) => lvl(-windChill(h.tempC, h.windKph), 15, 28),
      value: (h) => -windChill(h.tempC, h.windKph),
      fmt: (v) => `Wind chill down to ${Math.round(-v)}°C`,
    },
    { key: "wind", label: "Wind", level: (h) => lvl(h.windKph, 35, 50), value: (h) => h.windKph, fmt: (v) => `Up to ${Math.round(v)} km/h` },
    { key: "snow", label: "Snow", level: (h) => lvl(h.snowCm, 1, 2.5), value: (h) => h.snowCm, fmt: (v) => `Up to ${v.toFixed(1)} cm per hour` },
    { key: "gust", label: "Wind gust", level: (h) => lvl(h.gustKph, 60, 80), value: (h) => h.gustKph, fmt: (v) => `Gusts to ${Math.round(v)} km/h` },
    {
      key: "visibility",
      label: "Visibility",
      level: (h) => lvl(h.visibilityM, 1500, 400, true),
      value: (h) => -h.visibilityM,
      fmt: (v) => (-v >= 1000 ? `Down to ${(-v / 1000).toFixed(1)} km` : `Down to ${Math.round(-v)} m`),
    },
    { key: "rain", label: "Rain", level: (h) => lvl(h.rainMm, 0.5, 4), value: (h) => h.rainMm, fmt: (v) => (v > 0 ? `Up to ${v.toFixed(1)} mm per hour` : "Dry") },
  ];

  const hazards: HazardForecast[] = defs.map((d) => {
    const levels = hours.map(d.level);
    const worst = worstOf(levels);
    let peakIdx = 0;
    hours.forEach((h, i) => {
      if (d.value(h) > d.value(hours[peakIdx])) peakIdx = i;
    });
    const firstWorst = levels.findIndex((l) => l === worst);
    const peakAt = worst === "ok" ? null : hours[firstWorst]?.time ?? null;
    return { key: d.key, label: d.label, worst, hours: levels, peakAt, detail: hours.length ? d.fmt(d.value(hours[peakIdx])) : "" };
  });

  const worst = worstOf(hazards.map((h) => h.worst));
  // Peak = the hour with the most hazards at their worst.
  let peakAt: string | null = null;
  if (worst !== "ok") {
    let best = -1;
    hours.forEach((h, i) => {
      const s = hazards.reduce((n, z) => n + RANK[z.hours[i]] * (z.hours[i] === worst ? 3 : 1), 0);
      if (s > best) { best = s; peakAt = h.time; }
    });
  }
  return { lat, lng, drill, times: hours.map((h) => h.time), worst, peakAt, hazards };
}
