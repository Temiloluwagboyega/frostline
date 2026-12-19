import type { NextRequest } from "next/server";
import { coldRisk, frostbiteMinutes, windChill } from "@/lib/cold";
import type { WeatherAlert, WeatherReport } from "@/lib/types";

const UA = "Frostline/1.0 (winter emergency hackathon project)";
const cache = new Map<string, { at: number; data: WeatherReport }>();
const TTL = 5 * 60_000;

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return Response.json({ error: "Pass lat and lng as numbers." }, { status: 400 });
  }
  if (req.nextUrl.searchParams.get("drill") === "1") {
    const place = await getPlace(lat, lng).catch(() => undefined);
    return Response.json(drillReport(lat, lng, place));
  }
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return Response.json(hit.data);

  try {
    const [forecast, nws, place] = await Promise.all([
      getForecast(lat, lng),
      getNwsAlerts(lat, lng).catch(() => [] as WeatherAlert[]),
      getPlace(lat, lng).catch(() => undefined),
    ]);
    const c = forecast.current;
    const wc = windChill(c.temperature_2m, c.wind_speed_10m);
    const daily = forecast.daily.time.map((date: string, i: number) => ({
      date,
      minC: forecast.daily.temperature_2m_min[i],
      maxC: forecast.daily.temperature_2m_max[i],
      snowCm: forecast.daily.snowfall_sum[i],
      code: forecast.daily.weather_code[i],
    }));
    const hourly = forecast.hourly.time.map((time: string, i: number) => ({
      time,
      tempC: forecast.hourly.temperature_2m[i],
      snowfallCm: forecast.hourly.snowfall[i],
      precipProb: forecast.hourly.precipitation_probability[i] ?? 0,
      windKph: forecast.hourly.wind_speed_10m[i],
    }));

    const alerts = nws.length ? nws : deriveAlerts(wc, daily, hourly);
    const data: WeatherReport = {
      lat,
      lng,
      place,
      current: {
        tempC: c.temperature_2m,
        feelsC: Math.min(wc, c.apparent_temperature),
        windKph: c.wind_speed_10m,
        gustKph: c.wind_gusts_10m,
        snowDepthCm: Math.round((c.snow_depth ?? 0) * 100),
        snowfallCm: c.snowfall ?? 0,
        humidity: c.relative_humidity_2m,
        code: c.weather_code,
        isDay: c.is_day === 1,
        visibilityM: c.visibility ?? 0,
      },
      hourly,
      daily,
      alerts,
      frostbiteMinutes: frostbiteMinutes(wc),
      risk: coldRisk(wc, c.snowfall ?? 0, alerts.filter((a) => /warning|emergency/i.test(a.event)).length),
    };
    cache.set(key, { at: Date.now(), data });
    return Response.json(data);
  } catch (err) {
    return Response.json({ error: `Weather service unavailable: ${(err as Error).message}` }, { status: 502 });
  }
}

async function getForecast(lat: number, lng: number) {
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    current: "temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,snow_depth,snowfall,relative_humidity_2m,weather_code,is_day,visibility",
    hourly: "temperature_2m,snowfall,precipitation_probability,wind_speed_10m",
    daily: "temperature_2m_min,temperature_2m_max,snowfall_sum,weather_code",
    forecast_days: "5",
    forecast_hours: "24",
    timezone: "auto",
  }).toString();
  const res = await fetch(u, { cache: "no-store" });
  if (!res.ok) throw new Error(`forecast ${res.status}`);
  return res.json();
}

async function getNwsAlerts(lat: number, lng: number): Promise<WeatherAlert[]> {
  // NWS covers the United States only.
  if (lat < 18 || lat > 72 || lng < -180 || lng > -64) return [];
  const res = await fetch(`https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lng.toFixed(4)}`, {
    headers: { "User-Agent": UA, Accept: "application/geo+json" },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const json = await res.json();
  type F = { id: string; properties: Record<string, string> };
  return (json.features as F[]).slice(0, 8).map((f) => ({
    id: f.id,
    event: f.properties.event,
    severity: f.properties.severity,
    headline: f.properties.headline,
    description: f.properties.description,
    instruction: f.properties.instruction,
    onset: f.properties.onset,
    ends: f.properties.ends ?? f.properties.expires,
    area: f.properties.areaDesc,
    source: "nws" as const,
  }));
}

async function getPlace(lat: number, lng: number): Promise<string | undefined> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&lat=${lat}&lon=${lng}`,
    { headers: { "User-Agent": UA, "Accept-Language": "en" }, cache: "no-store" },
  );
  if (!res.ok) return undefined;
  const j = await res.json();
  const a = j.address ?? {};
  const local = a.city ?? a.town ?? a.village ?? a.suburb ?? a.county;
  const region = a.state ?? a.country;
  return [local, region].filter(Boolean).join(", ") || undefined;
}

/** Outside NWS coverage, raise our own warnings from the forecast so the feature works anywhere. */
function deriveAlerts(
  wc: number,
  daily: { date: string; minC: number; snowCm: number }[],
  hourly: { time: string; snowfallCm: number; windKph: number }[],
): WeatherAlert[] {
  const out: WeatherAlert[] = [];
  const minC = Math.min(...daily.slice(0, 2).map((d) => d.minC));
  if (wc <= -28 || minC <= -25) {
    out.push({
      id: "derived-cold",
      event: "Extreme cold warning",
      severity: "Severe",
      headline: `Wind chill near ${Math.round(Math.min(wc, minC))}°C`,
      description: "Frostbite can develop on exposed skin within 30 minutes. Limit time outdoors.",
      instruction: "Cover all exposed skin. Check on older neighbours and anyone without reliable heat.",
      source: "derived",
    });
  }
  const snow24 = hourly.reduce((s, h) => s + (h.snowfallCm ?? 0), 0);
  const maxWind = Math.max(...hourly.map((h) => h.windKph ?? 0));
  if (snow24 >= 15 && maxWind >= 50) {
    out.push({ id: "derived-blizzard", event: "Blizzard conditions likely", severity: "Severe", headline: `${Math.round(snow24)} cm of snow with gusts to ${Math.round(maxWind)} km/h`, description: "Whiteout conditions possible. Travel could become impossible.", instruction: "Avoid driving. If you must travel, carry a winter car kit.", source: "derived" });
  } else if (snow24 >= 10) {
    out.push({ id: "derived-snow", event: "Heavy snow expected", severity: "Moderate", headline: `${Math.round(snow24)} cm of snow in the next 24 hours`, description: "Roads will be slippery and some may close.", instruction: "Charge devices and stock up on essentials today.", source: "derived" });
  }
  return out;
}

/**
 * Storm drill: a simulated lake-effect blizzard so responders can rehearse,
 * and so the app can be demonstrated on a calm day. Always labelled as a drill.
 */
function drillReport(lat: number, lng: number, place?: string): WeatherReport {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const tempC = -17;
  const windKph = 52;
  const wc = windChill(tempC, windKph);
  const hourly = Array.from({ length: 24 }, (_, i) => {
    const t = new Date(now.getTime() + i * 3600_000);
    const storm = Math.max(0, Math.sin(((i + 2) / 20) * Math.PI));
    return {
      time: t.toISOString().slice(0, 16),
      tempC: Math.round((tempC - 3 * storm + (i > 18 ? 2 : 0)) * 10) / 10,
      snowfallCm: Math.round(storm * 3.4 * 10) / 10,
      precipProb: Math.round(60 + storm * 40),
      windKph: Math.round(38 + storm * 30),
    };
  });
  const daily = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(now.getTime() + i * 86400_000);
    return {
      date: d.toISOString().slice(0, 10),
      minC: [-22, -24, -19, -12, -8][i],
      maxC: [-14, -16, -11, -6, -3][i],
      snowCm: [38, 24, 9, 2, 0][i],
      code: [75, 75, 73, 71, 3][i],
    };
  });
  const alerts: WeatherAlert[] = [
    {
      id: "drill-blizzard",
      event: "Blizzard warning (drill)",
      severity: "Extreme",
      headline: "Lake-effect snow of 60 to 90 cm with gusts to 80 km/h until tomorrow evening",
      description:
        "This is a Frostline storm drill, not a real warning. Whiteout conditions with visibility near zero. Travel will be very dangerous to impossible. Widespread power outages are possible.",
      instruction: "Do not travel. If you are stranded, stay with your vehicle. Check on neighbours who live alone.",
      source: "derived",
    },
    {
      id: "drill-cold",
      event: "Extreme cold warning (drill)",
      severity: "Severe",
      headline: `Wind chill near ${Math.round(wc)}°C tonight`,
      description: "This is a Frostline storm drill. Frostbite can develop on exposed skin in under 30 minutes.",
      instruction: "Cover all exposed skin and limit time outdoors.",
      source: "derived",
    },
  ];
  return {
    lat,
    lng,
    place: place ? `${place} (storm drill)` : "Storm drill",
    current: { tempC, feelsC: wc, windKph, gustKph: 81, snowDepthCm: 46, snowfallCm: 3.1, humidity: 88, code: 75, isDay: true, visibilityM: 150 },
    hourly,
    daily,
    alerts,
    frostbiteMinutes: frostbiteMinutes(wc),
    risk: coldRisk(wc, 3.1, 2),
  };
}
