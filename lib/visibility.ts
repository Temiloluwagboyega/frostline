import "server-only";
import type { Incident, User } from "./types";

/**
 * Who can see what.
 * - Responders and dispatchers: everything.
 * - The reporter (by device token or account) and the assigned volunteer: their own request in full.
 * - Everyone else: no names, phone numbers or messages, and the location blurred to about 100 m.
 */
export function canSeeFull(i: Incident, user: User | null, reporterToken?: string | null) {
  if (user && (user.role === "responder" || user.role === "dispatcher")) return true;
  if (reporterToken && i.reporterToken && reporterToken === i.reporterToken) return true;
  if (user && i.reporterUserId === user.id) return true;
  if (user && i.assignee?.userId === user.id) return true;
  // A host asked to take this person in needs to know who is coming.
  if (user && i.placement?.hostUserId === user.id && i.placement.status !== "declined") return true;
  return false;
}

export function forViewer(i: Incident, user: User | null, reporterToken?: string | null): Incident {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { reporterToken: _t, ...rest } = i;
  if (canSeeFull(i, user, reporterToken)) return rest;
  return {
    ...rest,
    name: undefined,
    phone: undefined,
    messages: [],
    placement: i.placement ? { ...i.placement, address: undefined, lat: undefined, lng: undefined, hostName: "A local host", note: undefined } : undefined,
    lat: Math.round(i.lat * 1000) / 1000,
    lng: Math.round(i.lng * 1000) / 1000,
    timeline: i.timeline.map((t) => ({ ...t, by: t.by === "Frostline" ? t.by : "Crew" })),
    redacted: true,
  };
}
