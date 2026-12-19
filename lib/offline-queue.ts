"use client";

/**
 * When there's no signal, an SOS is kept on the phone and sent automatically
 * as soon as the connection returns.
 */
const KEY = "fl:sos-queue";

export interface QueuedSOS {
  localId: string;
  queuedAt: string;
  payload: Record<string, unknown>;
}

export function readQueue(): QueuedSOS[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeQueue(q: QueuedSOS[]) {
  localStorage.setItem(KEY, JSON.stringify(q));
  window.dispatchEvent(new Event("fl:queue"));
}

export function enqueue(payload: Record<string, unknown>): QueuedSOS {
  const item = { localId: Math.random().toString(36).slice(2), queuedAt: new Date().toISOString(), payload };
  writeQueue([...readQueue(), item]);
  return item;
}

/** Try to send everything waiting. Returns the incidents that were created, keyed by local id. */
export async function flushQueue(): Promise<Record<string, string>> {
  const q = readQueue();
  if (!q.length || !navigator.onLine) return {};
  const sent: Record<string, string> = {};
  const left: QueuedSOS[] = [];
  for (const item of q) {
    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...item.payload, queuedAt: item.queuedAt }),
      });
      if (!res.ok) throw new Error();
      const { incident, reporterToken } = await res.json();
      sent[item.localId] = incident.id;
      rememberRequest(incident.id, incident.ref, reporterToken);
    } catch {
      left.push(item);
    }
  }
  writeQueue(left);
  if (Object.keys(sent).length) {
    localStorage.setItem("fl:sent-map", JSON.stringify({ ...JSON.parse(localStorage.getItem("fl:sent-map") ?? "{}"), ...sent }));
  }
  return sent;
}

/** Requests this device has made, so people can find their way back to tracking. */
export function rememberRequest(id: string, ref: string, token?: string) {
  try {
    const list: MyRequest[] = JSON.parse(localStorage.getItem("fl:mine") ?? "[]");
    const found = list.find((r) => r.id === id);
    if (found) {
      if (token) found.token = token;
    } else list.unshift({ id, ref, token, at: new Date().toISOString() });
    localStorage.setItem("fl:mine", JSON.stringify(list.slice(0, 10)));
  } catch {}
}

export interface MyRequest { id: string; ref: string; at: string; token?: string }

/** Proves to the server that this device made the request, without needing an account. */
export function reporterToken(id: string): string | undefined {
  return myRequests().find((r) => r.id === id || r.ref === id)?.token;
}

export function myRequests(): MyRequest[] {
  try {
    return JSON.parse(localStorage.getItem("fl:mine") ?? "[]");
  } catch {
    return [];
  }
}
