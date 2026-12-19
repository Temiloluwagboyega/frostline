import { INCIDENT_TYPES, VULNERABILITIES } from "./catalog";
import type { IncidentType, Priority, Vulnerability, WeatherSnapshot } from "./types";

export interface TriageInput {
  type: IncidentType;
  description: string;
  people: number;
  vulnerable: Vulnerability[];
  outdoors: boolean;
  hasHeat: boolean;
  weather?: WeatherSnapshot;
}

const RED_FLAGS: { pattern: RegExp; points: number; reason: string }[] = [
  { pattern: /\b(unconscious|not breathing|unresponsive|passed out|collapsed)\b/i, points: 40, reason: "Possible loss of consciousness" },
  { pattern: /\b(confus|slurr|drowsy|stopped shivering)/i, points: 22, reason: "Signs of severe hypothermia" },
  { pattern: /\b(bleed|blood|broken|fracture|can'?t (move|get up|walk))/i, points: 18, reason: "Possible serious injury" },
  { pattern: /\b(baby|infant|newborn)\b/i, points: 12, reason: "Infant involved" },
  { pattern: /\b(oxygen|dialysis|ventilator|cpap|insulin)\b/i, points: 15, reason: "Depends on medicine or equipment" },
  { pattern: /\b(headache|dizzy|nause|generator inside|alarm)\b/i, points: 12, reason: "Possible carbon monoxide exposure" },
  { pattern: /\b(fuel|gas) (is )?(low|out|empty)|out of (fuel|gas)/i, points: 10, reason: "Running out of fuel for heat" },
  { pattern: /\b(alone|by myself|no one)\b/i, points: 6, reason: "Person is alone" },
  { pattern: /\b(hours|all night|since yesterday)\b/i, points: 6, reason: "Exposed for a long time" },
];

export interface TriageResult {
  score: number;
  priority: Priority;
  reasons: string[];
}

/**
 * Transparent, rule-based triage. Every point added comes with a reason that the
 * responder can read, so nobody has to trust a black box in an emergency.
 */
export function triage(input: TriageInput): TriageResult {
  const meta = INCIDENT_TYPES[input.type];
  let score = meta.base;
  const reasons: string[] = [`${meta.short}: base urgency ${meta.base}`];

  for (const v of input.vulnerable) {
    const w = VULNERABILITIES[v].weight;
    score += w;
    reasons.push(`${VULNERABILITIES[v].label} (+${w})`);
  }

  if (input.people > 1) {
    const extra = Math.min(15, (input.people - 1) * 3);
    score += extra;
    reasons.push(`${input.people} people affected (+${extra})`);
  }

  if (input.outdoors) {
    score += 10;
    reasons.push("Exposed outdoors or in a vehicle (+10)");
  }
  if (!input.hasHeat) {
    score += 8;
    reasons.push("No source of heat (+8)");
  }

  const wc = input.weather?.windChillC;
  if (typeof wc === "number") {
    const exposed = input.outdoors || !input.hasHeat;
    if (wc <= -40 && exposed) {
      score += 20;
      reasons.push(`Wind chill ${Math.round(wc)}°C: skin freezes in minutes (+20)`);
    } else if (wc <= -28 && exposed) {
      score += 12;
      reasons.push(`Wind chill ${Math.round(wc)}°C: frostbite in under 30 min (+12)`);
    } else if (wc <= -15 && exposed) {
      score += 6;
      reasons.push(`Wind chill ${Math.round(wc)}°C (+6)`);
    }
  }
  if ((input.weather?.snowfallCm ?? 0) >= 2) {
    score += 4;
    reasons.push(`Heavy snow falling now (+4)`);
  }

  for (const flag of RED_FLAGS) {
    if (flag.pattern.test(input.description)) {
      score += flag.points;
      reasons.push(`${flag.reason} (+${flag.points})`);
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const priority: Priority = score >= 80 ? "critical" : score >= 60 ? "high" : score >= 40 ? "medium" : "low";
  return { score, priority, reasons };
}
