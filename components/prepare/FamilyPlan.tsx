"use client";

import { Printer } from "lucide-react";
import { useLocalState } from "@/lib/client";

interface Plan {
  household: string;
  meetHome: string;
  meetAway: string;
  contactName: string;
  contactPhone: string;
  medicines: string;
  checkOn: string;
  checksOnUs: string;
}

const EMPTY: Plan = { household: "", meetHome: "", meetAway: "", contactName: "", contactPhone: "", medicines: "", checkOn: "", checksOnUs: "" };

const FIELDS: { key: keyof Plan; label: string; hint: string; area?: boolean; type?: string }[] = [
  { key: "household", label: "Who lives here", hint: "Names, and anything responders should know" , area: true },
  { key: "meetHome", label: "Meeting place near home", hint: "e.g. the corner shop on Elm St" },
  { key: "meetAway", label: "Meeting place if you can't get home", hint: "e.g. Grandma's house, the library" },
  { key: "contactName", label: "Out-of-area contact", hint: "Someone far away everyone can call" },
  { key: "contactPhone", label: "Their phone number", hint: "", type: "tel" },
  { key: "medicines", label: "Medicines and doses", hint: "Name, dose and when, for each person", area: true },
  { key: "checkOn", label: "We check on", hint: "Neighbours or relatives who may need help" },
  { key: "checksOnUs", label: "Who checks on us", hint: "And when you'll call each other" },
];

export function FamilyPlan() {
  const [plan, setPlan] = useLocalState<Plan>("fl:family-plan", EMPTY);
  const filled = FIELDS.filter((f) => plan[f.key].trim()).length;

  return (
    <div className="family-plan rounded-[var(--radius-panel)] border border-frost bg-white p-5 sm:p-6 print:border-0 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-slate">
          {filled} of {FIELDS.length} filled in. Saved on this device only.
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-white hover:bg-glacier"
        >
          <Printer className="h-4 w-4" aria-hidden /> Print plan
        </button>
      </div>
      <h3 className="display hidden text-3xl print:block">Our winter emergency plan</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f.key} className={f.area ? "sm:col-span-2" : ""}>
            <label htmlFor={`plan-${f.key}`} className="block font-semibold">{f.label}</label>
            {f.area ? (
              <textarea
                id={`plan-${f.key}`}
                rows={3}
                value={plan[f.key]}
                placeholder={f.hint}
                onChange={(e) => setPlan((p) => ({ ...p, [f.key]: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-frost px-3 py-2 placeholder:text-slate/70 print:border-0 print:p-0 print:placeholder:text-transparent"
              />
            ) : (
              <input
                id={`plan-${f.key}`}
                type={f.type ?? "text"}
                value={plan[f.key]}
                placeholder={f.hint}
                onChange={(e) => setPlan((p) => ({ ...p, [f.key]: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-frost px-3 py-2 placeholder:text-slate/70 print:border-0 print:p-0 print:placeholder:text-transparent"
              />
            )}
          </div>
        ))}
      </div>
      <p className="mt-6 hidden text-sm print:block">
        In a life-threatening emergency call your local emergency number (911 in the US and Canada, 112 in Europe).
      </p>
    </div>
  );
}
