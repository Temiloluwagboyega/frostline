"use client";

import { useMemo } from "react";
import { Check, Lightbulb } from "lucide-react";
import { useLocalState } from "@/lib/client";
import { HOUSEHOLD_OPTIONS, KIT, PERSONAL_TIPS, type Household } from "@/lib/prepare-content";

interface KitState {
  household: Household[];
  done: string[];
}

export function KitPlanner() {
  const [state, setState, ready] = useLocalState<KitState>("fl:kit", { household: [], done: [] });
  const household = new Set(state.household);
  const done = new Set(state.done);

  const sections = useMemo(
    () =>
      KIT.filter((s) => !s.when || state.household.includes(s.when)).map((s) => ({
        ...s,
        items: s.items.filter((i) => !i.when || state.household.includes(i.when)),
      })),
    [state.household],
  );
  const all = sections.flatMap((s) => s.items);
  const doneCount = all.filter((i) => done.has(i.id)).length;
  const pct = all.length ? Math.round((doneCount / all.length) * 100) : 0;
  const tips = PERSONAL_TIPS.filter((t) => household.has(t.when)).slice(0, 4);

  const toggleHousehold = (h: Household) =>
    setState((s) => ({ ...s, household: s.household.includes(h) ? s.household.filter((x) => x !== h) : [...s.household, h] }));
  const toggleItem = (id: string) =>
    setState((s) => ({ ...s, done: s.done.includes(id) ? s.done.filter((x) => x !== id) : [...s.done, id] }));

  const message =
    pct === 100 ? "Your kit is complete. Check dates on food, water and batteries each autumn." :
    pct >= 70 ? "Nearly there. Finish the last few items before the next storm." :
    pct >= 30 ? "A good start. Work through one section at a time." :
    "Tick off what you already have. Most homes are closer than they think.";

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="lg:sticky lg:top-20 lg:self-start">
        <p className="text-sm font-semibold text-slate">Your readiness</p>
        <p
          className="display mt-1 text-[clamp(5rem,18vw,9.5rem)] leading-none"
          style={{ color: pct === 100 ? "var(--color-thaw)" : "var(--color-ink)" }}
          aria-live="polite"
        >
          {ready ? pct : 0}
          <span className="text-[0.45em] align-top">%</span>
        </p>
        <div className="mt-3 h-2 w-full max-w-sm overflow-hidden rounded-full bg-frost" aria-hidden>
          <div className="h-full rounded-full bg-thaw transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-3 max-w-sm text-slate">
          {doneCount} of {all.length} items ready. {message}
        </p>

        <fieldset className="mt-8">
          <legend className="font-bold">Tell us about your household</legend>
          <p className="mt-1 text-sm text-slate">We add the items and advice that fit. Saved only on this device.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {HOUSEHOLD_OPTIONS.map((o) => {
              const on = household.has(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleHousehold(o.id)}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                    on ? "border-ink bg-ink text-white" : "border-frost bg-white text-ink hover:border-slate"
                  }`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {tips.length > 0 && (
          <ul className="mt-6 space-y-3">
            {tips.map((t) => (
              <li key={t.when} className="flex gap-3 rounded-[var(--radius-panel)] bg-ice/35 p-3 text-sm">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-glacier" aria-hidden />
                <span>{t.tip}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-6">
        {sections.map((s) => {
          const sDone = s.items.filter((i) => done.has(i.id)).length;
          return (
            <section key={s.id} aria-labelledby={`kit-${s.id}`} className="border-t-2 border-ink pt-4">
              <div className="flex items-baseline justify-between gap-4">
                <h3 id={`kit-${s.id}`} className="wide text-xl font-bold">{s.title}</h3>
                <span className={`text-sm font-semibold ${sDone === s.items.length ? "text-thaw" : "text-slate"}`}>
                  {sDone}/{s.items.length}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate">{s.why}</p>
              <ul className="mt-3 divide-y divide-frost">
                {s.items.map((i) => {
                  const on = done.has(i.id);
                  return (
                    <li key={i.id}>
                      <label className="flex cursor-pointer items-start gap-3 py-2.5">
                        <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggleItem(i.id)} />
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border-2 transition-colors peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-glacier ${
                            on ? "border-thaw bg-thaw text-white" : "border-slate/50 bg-white"
                          }`}
                          aria-hidden
                        >
                          {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </span>
                        <span>
                          <span className={`font-medium ${on ? "text-slate line-through decoration-slate/40" : ""}`}>{i.label}</span>
                          {i.detail && <span className="block text-sm text-slate">{i.detail}</span>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
