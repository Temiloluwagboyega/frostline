import type { Metadata } from "next";
import { ColdCalculator } from "@/components/prepare/ColdCalculator";
import { FamilyPlan } from "@/components/prepare/FamilyPlan";
import { Guides } from "@/components/prepare/Guides";
import { KitPlanner } from "@/components/prepare/KitPlanner";

export const metadata: Metadata = {
  title: "Prepare",
  description: "Build your winter emergency kit, check how fast frostbite sets in, and learn what to do in a cold-weather emergency.",
};

const JUMP = [
  { href: "#kit", label: "Your kit" },
  { href: "#cold", label: "Cold exposure" },
  { href: "#guides", label: "Guides" },
  { href: "#plan", label: "Family plan" },
];

export default function PreparePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:pt-12">
      {/* When printing, only the family plan goes on paper. */}
      <style>{`@media print { header, nav, .no-print { display: none !important; } main { padding: 0 !important; } }`}</style>

      <div className="no-print">
        <h1 className="display max-w-3xl text-[clamp(2.4rem,7vw,4.5rem)]">Get ready before the storm does</h1>
        <p className="mt-4 max-w-2xl text-lg text-slate">
          Everything here works without a signal, and your answers stay on this phone.
        </p>
        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2">
          {JUMP.map((j) => (
            <a key={j.href} href={j.href} className="rounded-full border border-frost bg-white px-3 py-1.5 text-sm font-semibold hover:border-ink">
              {j.label}
            </a>
          ))}
        </nav>
      </div>

      <section id="kit" aria-labelledby="kit-h" className="no-print mt-14 scroll-mt-20">
        <h2 id="kit-h" className="sr-only">Your kit</h2>
        <KitPlanner />
      </section>

      <section id="cold" aria-labelledby="cold-h" className="no-print mt-20 scroll-mt-20">
        <h2 id="cold-h" className="display text-3xl sm:text-4xl">How long can you stay out?</h2>
        <p className="mt-2 max-w-2xl text-slate">
          Wind steals heat from skin. Set the temperature and wind to see how cold it really feels and how quickly frostbite can start.
        </p>
        <div className="mt-6">
          <ColdCalculator />
        </div>
      </section>

      <section id="guides" aria-labelledby="guides-h" className="no-print mt-20 scroll-mt-20">
        <h2 id="guides-h" className="display text-3xl sm:text-4xl">What to do when</h2>
        <p className="mt-2 max-w-2xl text-slate">Short, plain steps for the winter emergencies that hurt people most.</p>
        <div className="mt-6 max-w-3xl">
          <Guides />
        </div>
      </section>

      <section id="plan" aria-labelledby="plan-h" className="mt-20 scroll-mt-20 pb-8">
        <h2 id="plan-h" className="display text-3xl sm:text-4xl print:hidden">Make a family plan</h2>
        <p className="mt-2 max-w-2xl text-slate print:hidden">
          Phones die and networks jam. Write down where you&apos;ll meet and who you&apos;ll call, then print it and stick it on the fridge.
        </p>
        <div className="mt-6 max-w-3xl">
          <FamilyPlan />
        </div>
      </section>
    </div>
  );
}
