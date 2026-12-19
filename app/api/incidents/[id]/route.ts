import { INCIDENT_TYPES, STATUS_META } from "@/lib/catalog";
import { bad, body, num, str } from "@/lib/api-utils";
import { currentUser, isStaff } from "@/lib/auth";
import { mutate, readDB } from "@/lib/store";
import { forViewer } from "@/lib/visibility";
import type { Message, Status } from "@/lib/types";

export async function GET(req: Request, ctx: RouteContext<"/api/incidents/[id]">) {
  const { id } = await ctx.params;
  const [db, user] = await Promise.all([readDB(), currentUser()]);
  const incident = db.incidents.find((i) => i.id === id || i.ref === id);
  if (!incident) return bad("No request with that reference.", 404);
  return Response.json({ incident: forViewer(incident, user, req.headers.get("x-reporter-token")), serverTime: new Date().toISOString() });
}

/**
 * Actions, each checked against who is asking:
 *  { action: "status", status, note? }   staff: any; assigned volunteer: en_route/on_scene/resolved; reporter: cancelled
 *  { action: "assign", etaMinutes?, kind?, name?, unit?, userId? }
 *        responder: assigns their own unit; dispatcher: anyone (incl. a volunteer); volunteer: themselves, non-critical only
 *  { action: "message", text }           staff, the assigned volunteer, the accepted host, or the reporter
 *  { action: "place", volunteerId, note? }  staff: offer a host home to this person
 *  { action: "placement", decision }       the host: "accept" | "decline"; staff: "end"
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/incidents/[id]">) {
  const { id } = await ctx.params;
  const b = await body(req);
  const action = str(b.action);
  const user = await currentUser();
  const token = req.headers.get("x-reporter-token");
  const now = new Date().toISOString();

  const result = await mutate((db) => {
    const inc = db.incidents.find((i) => i.id === id || i.ref === id);
    if (!inc) return { error: "No request with that reference.", code: 404 } as const;
    const isReporter = (!!token && token === inc.reporterToken) || (!!user && inc.reporterUserId === user.id);
    const isAssignedVolunteer = !!user && user.role === "volunteer" && inc.assignee?.userId === user.id;
    const staff = isStaff(user);
    const isHost = !!user && inc.placement?.hostUserId === user.id;
    const actor = user ? (staff ? user.unit ?? user.name : user.name) : inc.name ?? "Reporter";

    if (action === "status") {
      const status = str(b.status) as Status;
      if (!(status in STATUS_META)) return { error: "Unknown status.", code: 400 } as const;
      const allowed =
        staff ||
        (isAssignedVolunteer && ["en_route", "on_scene", "resolved"].includes(status)) ||
        (isReporter && status === "cancelled");
      if (!allowed) return { error: user ? "You can't change this request's status." : "Sign in as a responder to update requests.", code: 403 } as const;
      inc.status = status;
      inc.timeline.push({ at: now, status, note: str(b.note, 200) || STATUS_META[status].label, by: actor });
      if (isAssignedVolunteer && status === "resolved") {
        const v = db.volunteers.find((x) => x.userId === user!.id);
        if (v) { v.tasksDone += 1; v.available = true; }
      }
    } else if (action === "assign") {
      if (!user) return { error: "Sign in to take a request.", code: 401 } as const;
      if (user.role === "resident") return { error: "Only responders and volunteers can take requests.", code: 403 } as const;
      let assignee;
      if (user.role === "volunteer") {
        if (!inc.volunteerOk || inc.priority === "critical" || !INCIDENT_TYPES[inc.type].volunteerFriendly)
          return { error: "This request needs trained responders.", code: 403 } as const;
        if (inc.assignee && inc.assignee.userId !== user.id) return { error: "Someone else already took this request.", code: 409 } as const;
        assignee = { kind: "volunteer" as const, userId: user.id, name: user.name, unit: "Volunteer", etaMinutes: num(b.etaMinutes) ?? undefined };
        const v = db.volunteers.find((x) => x.userId === user.id);
        if (v) v.available = false;
      } else if (staff && str(b.kind) === "volunteer") {
        const vol = db.volunteers.find((x) => x.name === str(b.name, 60) || x.id === str(b.volunteerId));
        if (!vol) return { error: "That volunteer isn't registered.", code: 404 } as const;
        assignee = { kind: "volunteer" as const, userId: vol.userId, name: vol.name, unit: "Volunteer", etaMinutes: num(b.etaMinutes) ?? undefined };
        vol.available = false;
      } else if (user.role === "dispatcher" && str(b.name, 60)) {
        const target = db.users.find((u) => u.unit === str(b.name, 60));
        assignee = { kind: "responder" as const, userId: target?.id, name: str(b.name, 60), unit: target?.service ?? (str(b.unit, 40) || undefined), etaMinutes: num(b.etaMinutes) ?? undefined };
      } else {
        assignee = { kind: "responder" as const, userId: user.id, name: user.unit ?? user.name, unit: user.service, etaMinutes: num(b.etaMinutes) ?? undefined };
      }
      inc.assignee = assignee;
      if (inc.status === "reported") inc.status = "assigned";
      inc.timeline.push({ at: now, status: inc.status, note: `${assignee.name}${assignee.unit ? ` (${assignee.unit})` : ""} took this request`, by: actor });
    } else if (action === "message") {
      const text = str(b.text, 500);
      if (!text) return { error: "Write a message first.", code: 400 } as const;
      let from: Message["from"];
      let name: string | undefined;
      if (staff) { from = "responder"; name = user!.unit ?? user!.name; }
      else if (isAssignedVolunteer || (isHost && inc.placement?.status === "accepted")) { from = "volunteer"; name = user!.name; }
      else if (isReporter) { from = "reporter"; name = inc.name; }
      else return { error: "Only the reporter and the crew on this request can send messages.", code: 403 } as const;
      inc.messages.push({ at: now, from, name, text });
    } else if (action === "place") {
      if (!staff) return { error: "Only responders and dispatchers can place someone with a host.", code: 403 } as const;
      const v = db.volunteers.find((x) => x.id === str(b.volunteerId));
      if (!v?.host?.active) return { error: "That host isn't offering a room right now.", code: 404 } as const;
      if (v.host.bedsFree < Math.max(1, inc.people)) return { error: `That host has ${v.host.bedsFree} free ${v.host.bedsFree === 1 ? "bed" : "beds"}; this request needs ${inc.people}.`, code: 409 } as const;
      if (inc.vulnerable.includes("child") && !v.host.kidsOk) return { error: `${v.name} can't host children.`, code: 409 } as const;
      if (inc.vulnerable.includes("pet") && !v.host.petsOk) return { error: `${v.name} can't take pets.`, code: 409 } as const;
      if (inc.placement && ["offered", "accepted"].includes(inc.placement.status))
        return { error: `Already ${inc.placement.status === "offered" ? "waiting on" : "placed with"} ${inc.placement.hostName}.`, code: 409 } as const;
      inc.placement = { volunteerId: v.id, hostUserId: v.userId, hostName: v.name, status: "offered", offeredBy: actor, at: now, note: str(b.note, 200) || undefined };
      inc.timeline.push({ at: now, status: inc.status, note: `Asked ${v.name} to host ${inc.people} ${inc.people === 1 ? "person" : "people"}`, by: actor });
    } else if (action === "placement") {
      const p = inc.placement;
      const decision = str(b.decision);
      if (!p) return { error: "No host has been asked yet.", code: 404 } as const;
      const v = db.volunteers.find((x) => x.id === p.volunteerId);
      if (decision === "end") {
        if (!staff && !isHost) return { error: "Only the host or a responder can end a stay.", code: 403 } as const;
        if (p.status === "accepted" && v?.host) v.host.bedsFree = Math.min(v.host.beds, v.host.bedsFree + Math.max(1, inc.people));
        p.status = "ended";
        inc.timeline.push({ at: now, status: inc.status, note: `Stay with ${p.hostName} ended`, by: actor });
      } else {
        if (!isHost) return { error: "Only the host can answer this.", code: 403 } as const;
        if (p.status !== "offered") return { error: `This was already ${p.status}.`, code: 409 } as const;
        if (decision === "accept") {
          if (!v?.host || v.host.bedsFree < Math.max(1, inc.people)) return { error: "You don't have enough free beds listed. Update your offer first.", code: 409 } as const;
          v.host.bedsFree -= Math.max(1, inc.people);
          p.status = "accepted";
          p.address = v.host.address;
          p.lat = v.lat;
          p.lng = v.lng;
          inc.timeline.push({ at: now, status: inc.status, note: `${v.name} accepted: a warm room is ready`, by: v.name });
          inc.messages.push({ at: now, from: "volunteer", name: v.name, text: `Hi, I'm ${v.name.split(" ")[0]}. You're welcome to stay with us${v.host.address ? ` at ${v.host.address}` : ""}. Message me here when you're on your way.` });
        } else if (decision === "decline") {
          p.status = "declined";
          inc.timeline.push({ at: now, status: inc.status, note: `${v?.name ?? "The host"} can't host right now`, by: v?.name ?? "Host" });
        } else return { error: "Answer accept or decline.", code: 400 } as const;
      }
      p.at = now;
    } else {
      return { error: "Unknown action.", code: 400 } as const;
    }
    inc.updatedAt = now;
    return { incident: forViewer(inc, user, token) } as const;
  });

  if ("error" in result) return bad(result.error!, result.code);
  return Response.json(result);
}
