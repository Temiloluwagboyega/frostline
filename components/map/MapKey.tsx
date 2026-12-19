import { HAZARD_META, PRIORITY_META } from "@/lib/catalog";
import { PLACE_STYLE, hazardSign, requestPin, serviceDot, shelterTile, volunteerBadge } from "@/lib/map-markers";
import type { HazardKind, Place } from "@/lib/types";

/** The map key, drawn with the very same markers the map uses. */
const Mark = ({ html, w = 22 }: { html: string; w?: number }) => (
  <span className="inline-grid shrink-0 place-items-center" style={{ width: w, height: 26 }} dangerouslySetInnerHTML={{ __html: html }} />
);

export function MapKey({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  const muted = dark ? "text-slate" : "text-slate";
  const head = `mb-1 text-[11px] font-bold ${dark ? "text-white" : "text-ink"}`;
  const small = (html: string) => html.replace(/--w:\d+px/, "--w:20px").replace(/width="\d+" height="\d+" viewBox="0 0 32 40"/, 'width="20" height="25" viewBox="0 0 32 40"');
  return (
    <div className={`grid gap-3 text-[11px] ${compact ? "grid-cols-2" : "sm:grid-cols-2"} ${dark ? "text-ice" : "text-ink"}`}>
      <div>
        <p className={head}>Help requests</p>
        <ul className="space-y-0.5">
          {(["critical", "high", "medium", "low"] as const).map((p) => (
            <li key={p} className="flex items-center gap-1.5">
              <Mark html={small(requestPin({ type: "other", color: PRIORITY_META[p].color, score: 0, selected: false, critical: false, muted: true }).html)} />
              {PRIORITY_META[p].label}
            </li>
          ))}
        </ul>
        <p className={`mt-1 ${muted}`}>The icon shows what&apos;s wrong; the tag is the urgency score.</p>
      </div>
      <div>
        <p className={head}>Warm places</p>
        <ul className="space-y-0.5">
          <li className="flex items-center gap-1.5"><Mark html={shelterTile({ kind: "warming", color: "#1f9d6e", official: false, size: 20 }).html} /> Open</li>
          <li className="flex items-center gap-1.5"><Mark html={shelterTile({ kind: "overnight", color: "#f0a92b", official: false, size: 20 }).html} /> Full</li>
          <li className="flex items-center gap-1.5"><Mark html={shelterTile({ kind: "charging", color: "#8aa0b3", official: false, size: 20 }).html} /> Closed</li>
          <li className="flex items-center gap-1.5"><Mark html={shelterTile({ kind: "overnight", color: "#1f9d6e", official: true, size: 20 }).html} /> Official (FEMA, agency)</li>
        </ul>
      </div>
      <div>
        <p className={head}>Road hazards</p>
        <ul className="space-y-0.5">
          {(["ice", "closed", "downed_line", "flooding"] as HazardKind[]).map((k) => (
            <li key={k} className="flex items-center gap-1.5"><Mark html={hazardSign(k, HAZARD_META[k].color)} w={30} /> {HAZARD_META[k].label}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className={head}>Services and people</p>
        <ul className="space-y-0.5">
          {(["hospital", "fire_station", "police", "pharmacy"] as Place["kind"][]).map((k) => (
            <li key={k} className="flex items-center gap-1.5"><Mark html={serviceDot(k)} /> {PLACE_STYLE[k].label}</li>
          ))}
          <li className="flex items-center gap-1.5"><Mark html={volunteerBadge(true, false)} /> Volunteer</li>
        </ul>
      </div>
    </div>
  );
}
