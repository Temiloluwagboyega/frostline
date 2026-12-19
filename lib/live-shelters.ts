"use client";

import { useMemo } from "react";
import { usePoll } from "./client";
import type { Shelter } from "./types";

export type LiveSources = { fema: "ok" | "unavailable"; osm: "ok" | "snapshot" | "unavailable" };

/** Real shelters from FEMA and OpenStreetMap around a point (refreshed every 10 minutes). */
export function useLiveShelters(center: { lat: number; lng: number } | null | undefined) {
  const url = center ? `/api/shelters/live?lat=${center.lat.toFixed(1)}&lng=${center.lng.toFixed(1)}` : null;
  const { data, loading } = usePoll<{ shelters: Shelter[]; sources: LiveSources; checkedAt: string }>(url, 600_000);
  return { shelters: data?.shelters ?? [], sources: data?.sources ?? null, checkedAt: data?.checkedAt ?? null, loading: loading && !data };
}

/** Frostline's own listings plus outside ones, without duplicates near the same spot. */
export function useAllShelters(own: Shelter[] | undefined, live: Shelter[]) {
  return useMemo(() => {
    const mine = own ?? [];
    const dupe = (s: Shelter) =>
      mine.some((m) => Math.abs(m.lat - s.lat) < 0.0008 && Math.abs(m.lng - s.lng) < 0.0008);
    return [...mine, ...live.filter((s) => !dupe(s))];
  }, [own, live]);
}

export const SOURCE_LABEL: Record<NonNullable<Shelter["source"]>, { label: string; note: string }> = {
  demo: { label: "Demo listing", note: "Sample data for the demo city" },
  agency: { label: "Listed by responders", note: "Capacity updated live by staff" },
  fema: { label: "FEMA live", note: "Official shelter open now, from the FEMA National Shelter System" },
  osm: { label: "OpenStreetMap", note: "Permanent shelter from OpenStreetMap. Call ahead to check space" },
};
