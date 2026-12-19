import { bad, body, str } from "@/lib/api-utils";
import { mutate } from "@/lib/store";

/** { action: "confirm" } or { action: "clear" } */
export async function POST(req: Request, ctx: RouteContext<"/api/hazards/[id]">) {
  const { id } = await ctx.params;
  const action = str((await body(req)).action);
  const out = await mutate((db) => {
    const h = db.hazards.find((x) => x.id === id);
    if (!h) return null;
    if (action === "clear") db.hazards = db.hazards.filter((x) => x.id !== id);
    else h.confirmations += 1;
    return h;
  });
  if (!out) return bad("That hazard is no longer listed.", 404);
  return Response.json({ hazard: out });
}
