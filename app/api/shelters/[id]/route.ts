import { bad, body, num, str } from "@/lib/api-utils";
import { mutate } from "@/lib/store";
import type { ShelterStatus } from "@/lib/types";

/** { occupancy?: number, delta?: number, status?: "open"|"full"|"closed" } */
export async function PATCH(req: Request, ctx: RouteContext<"/api/shelters/[id]">) {
  const { id } = await ctx.params;
  const b = await body(req);
  const out = await mutate((db) => {
    const s = db.shelters.find((x) => x.id === id);
    if (!s) return null;
    const occ = num(b.occupancy);
    const delta = num(b.delta);
    if (occ !== null) s.occupancy = occ;
    if (delta !== null) s.occupancy += delta;
    s.occupancy = Math.max(0, Math.min(s.capacity, Math.round(s.occupancy)));
    const status = str(b.status) as ShelterStatus;
    if (["open", "full", "closed"].includes(status)) s.status = status;
    else if (s.status !== "closed") s.status = s.occupancy >= s.capacity ? "full" : "open";
    s.updatedAt = new Date().toISOString();
    return s;
  });
  if (!out) return bad("That place is no longer listed.", 404);
  return Response.json({ shelter: out });
}
