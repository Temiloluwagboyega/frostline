import { STATUS_META } from "@/lib/catalog";
import { bad, body, num, str } from "@/lib/api-utils";
import { mutate, readDB } from "@/lib/store";
import type { Message, Status } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/incidents/[id]">) {
  const { id } = await ctx.params;
  const db = await readDB();
  const incident = db.incidents.find((i) => i.id === id || i.ref === id);
  if (!incident) return bad("No request with that reference.", 404);
  return Response.json({ incident, serverTime: new Date().toISOString() });
}

/**
 * Actions:
 *  { action: "status", status, by, note? }
 *  { action: "assign", kind, name, unit?, etaMinutes? }
 *  { action: "message", from, name?, text }
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/incidents/[id]">) {
  const { id } = await ctx.params;
  const b = await body(req);
  const action = str(b.action);
  const now = new Date().toISOString();

  const result = await mutate((db) => {
    const inc = db.incidents.find((i) => i.id === id || i.ref === id);
    if (!inc) return { error: "No request with that reference.", code: 404 } as const;

    if (action === "status") {
      const status = str(b.status) as Status;
      if (!(status in STATUS_META)) return { error: "Unknown status.", code: 400 } as const;
      inc.status = status;
      inc.timeline.push({ at: now, status, note: str(b.note, 200) || STATUS_META[status].label, by: str(b.by, 60) || "Dispatch" });
    } else if (action === "assign") {
      const kind = b.kind === "volunteer" ? "volunteer" : "responder";
      const name = str(b.name, 60);
      if (!name) return { error: "Say who is taking this request.", code: 400 } as const;
      inc.assignee = { kind, name, unit: str(b.unit, 40) || undefined, etaMinutes: num(b.etaMinutes) ?? undefined };
      if (inc.status === "reported") inc.status = "assigned";
      inc.timeline.push({ at: now, status: inc.status, note: `${name}${inc.assignee.unit ? ` (${inc.assignee.unit})` : ""} took this request`, by: name });
      if (kind === "volunteer") {
        const v = db.volunteers.find((x) => x.name === name);
        if (v) v.available = false;
      }
    } else if (action === "message") {
      const text = str(b.text, 500);
      if (!text) return { error: "Write a message first.", code: 400 } as const;
      const from = (["reporter", "responder", "volunteer"].includes(str(b.from)) ? str(b.from) : "reporter") as Message["from"];
      inc.messages.push({ at: now, from, name: str(b.name, 60) || undefined, text });
    } else {
      return { error: "Unknown action.", code: 400 } as const;
    }
    inc.updatedAt = now;
    return { incident: inc } as const;
  });

  if ("error" in result) return bad(result.error!, result.code);
  return Response.json(result);
}
