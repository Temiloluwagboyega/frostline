import type { Priority } from "./types";

/** Wind chill in °C (Environment Canada / NWS metric formula). Valid for T ≤ 10°C and wind > 4.8 km/h. */
export function windChill(tempC: number, windKph: number): number {
  if (tempC > 10 || windKph <= 4.8) return round1(tempC);
  const v = Math.pow(windKph, 0.16);
  return round1(13.12 + 0.6215 * tempC - 11.37 * v + 0.3965 * tempC * v);
}

/**
 * Minutes until exposed skin can freeze, from the Environment Canada wind-chill
 * hazard bands. Returns null when the risk is low.
 */
export function frostbiteMinutes(windChillC: number): number | null {
  if (windChillC > -28) return null;
  if (windChillC > -40) return 30;
  if (windChillC > -48) return 10;
  if (windChillC > -55) return 5;
  return 2;
}

export function coldRisk(windChillC: number, snowfallCm = 0, alerts = 0): { level: Priority; label: string; summary: string } {
  if (windChillC <= -40 || alerts >= 2) {
    return { level: "critical", label: "Dangerous cold", summary: "Exposed skin can freeze in minutes. Stay inside and check on people who live alone." };
  }
  if (windChillC <= -28 || snowfallCm >= 5 || alerts === 1) {
    return { level: "high", label: "High risk", summary: "Frostbite is possible within 30 minutes. Cover up fully and avoid travel you can skip." };
  }
  if (windChillC <= -10 || snowfallCm > 0) {
    return { level: "medium", label: "Use caution", summary: "Cold enough to hurt. Dress in layers and keep your phone charged." };
  }
  return {
    level: "low",
    label: "Low risk",
    summary: windChillC < 0 ? "Cold, but not dangerous yet. A good time to check your winter kit." : "No winter danger right now. A good time to restock your kit.",
  };
}

export function round1(n: number) {
  return Math.round(n * 10) / 10;
}

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function formatKm(km: number) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

/** WMO weather code → short words. */
export function describeCode(code: number): string {
  if (code === 0) return "Clear";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Freezing fog";
  if (code >= 51 && code <= 55) return "Drizzle";
  if (code === 56 || code === 57) return "Freezing drizzle";
  if (code >= 61 && code <= 65) return "Rain";
  if (code === 66 || code === 67) return "Freezing rain";
  if (code >= 71 && code <= 75) return code === 75 ? "Heavy snow" : "Snow";
  if (code === 77) return "Snow grains";
  if (code >= 80 && code <= 82) return "Showers";
  if (code === 85 || code === 86) return code === 86 ? "Heavy snow showers" : "Snow showers";
  if (code >= 95) return "Thunderstorm";
  return "—";
}
