"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BedDouble, Check, Crosshair, HeartHandshake, House, KeyRound, ShieldCheck, Siren } from "lucide-react";
import { SKILLS } from "@/lib/catalog";
import { api, getPosition, useArea } from "@/lib/client";
import { useSession } from "@/lib/session";
import type { PublicUser, Role, Skill } from "@/lib/types";
import { Spinner } from "@/components/ui";

function homeFor(u: PublicUser, next: string | null) {
  if (next && next.startsWith("/")) return next;
  if (u.role === "responder" || u.role === "dispatcher") return "/console";
  if (u.role === "volunteer") return "/volunteer";
  return "/";
}

const input = "w-full rounded-lg border border-frost bg-white px-3 py-2.5 text-base outline-none transition-colors focus:border-ink";

/* ---------------- Sign in ---------------- */

const DEMOS: { as: string; title: string; who: string; sees: string; icon: typeof House }[] = [
  { as: "dispatcher", title: "Dispatcher", who: "Rosa, Erie County dispatch", sees: "Every request, every unit, assigns volunteers, resets the demo", icon: ShieldCheck },
  { as: "ems", title: "Paramedic", who: "Medic 12, Buffalo EMS", sees: "Medical and cold-injury calls first, full patient details", icon: Siren },
  { as: "fire", title: "Fire crew", who: "Engine 4, Buffalo Fire", sees: "CO alarms, stranded vehicles, flooding", icon: Siren },
  { as: "utility", title: "Utility crew", who: "Utility crew 3", sees: "Power outages and downed lines", icon: Siren },
  { as: "volunteer", title: "Volunteer", who: "Jo, 4x4 and first aid", sees: "Nearby non-critical jobs; names only after taking one", icon: HeartHandshake },
  { as: "host", title: "Host", who: "Aisha, spare warm room", sees: "Offers a room; gets asked to take someone in, accepts or declines", icon: BedDouble },
  { as: "resident", title: "Resident", who: "Sam", sees: "Their own requests and the public map", icon: House },
];

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { refresh } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const done = async (u: PublicUser) => {
    await refresh();
    router.push(homeFor(u, next));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("form");
    setErr(null);
    try {
      const { user } = await api<{ user: PublicUser }>("/api/auth/login", "POST", { email, password });
      await done(user);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  };

  const demo = async (as: string) => {
    setBusy(as);
    setErr(null);
    try {
      const { user } = await api<{ user: PublicUser }>("/api/auth/demo", "POST", { as });
      await done(user);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-10 md:grid-cols-[minmax(0,26rem)_1fr] md:py-16">
      <section>
        <h1 className="display text-6xl">Sign in</h1>
        <p className="mt-3 text-slate">
          For responders, dispatchers and volunteers. You never need an account to{" "}
          <Link href="/sos" className="font-semibold text-rescue-dark underline underline-offset-2">ask for help</Link>.
        </p>
        <form onSubmit={submit} className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Email</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Password</span>
            <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          </label>
          {err && <p role="alert" className="text-sm font-semibold text-rescue-dark">{err}</p>}
          <button disabled={!!busy} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3 font-bold text-white disabled:opacity-60">
            {busy === "form" && <Spinner />} Sign in
          </button>
        </form>
        <p className="mt-6 text-sm text-slate">
          New here? <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline underline-offset-2">Create an account</Link>
        </p>
      </section>

      <section aria-labelledby="demo-h" className="md:border-l md:border-frost md:pl-12">
        <h2 id="demo-h" className="text-lg font-bold">Try it as someone else</h2>
        <p className="mt-1 text-sm text-slate">
          Demo accounts for judges. Each role sees different things, enforced by the server, not just hidden in the page.
        </p>
        <ul className="mt-5 divide-y divide-frost border-y border-frost">
          {DEMOS.map((d) => (
            <li key={d.as}>
              <button
                onClick={() => demo(d.as)}
                disabled={!!busy}
                className="group flex w-full items-start gap-4 py-3.5 text-left transition-colors hover:bg-white disabled:opacity-60"
              >
                <d.icon className="mt-0.5 h-5 w-5 shrink-0 text-glacier" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-bold">{d.title}</span>
                    <span className="text-sm text-slate">{d.who}</span>
                  </span>
                  <span className="block text-sm text-slate">{d.sees}</span>
                </span>
                <span className="self-center text-sm font-semibold text-glacier opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  {busy === d.as ? <Spinner /> : "Use"}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate">Or sign in by hand: any demo email, such as medic12@frostline.demo, with the password frostline-demo.</p>
      </section>
    </div>
  );
}

/* ---------------- Sign up ---------------- */

const ROLES: { role: Exclude<Role, "dispatcher">; title: string; body: string; icon: typeof House }[] = [
  { role: "resident", title: "Resident", body: "Follow your requests from any device and save your details for faster SOS.", icon: House },
  { role: "volunteer", title: "Volunteer", body: "Get matched to neighbours who need a lift, supplies or a warm room.", icon: HeartHandshake },
  { role: "responder", title: "Responder", body: "Join your agency's console with the access code your agency gave you.", icon: ShieldCheck },
];

export function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const initial = params.get("role");
  const { refresh } = useSession();
  const { area } = useArea();

  const [role, setRole] = useState<Exclude<Role, "dispatcher">>(initial === "volunteer" || initial === "responder" ? initial : "resident");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [unit, setUnit] = useState("");
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loc, setLoc] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const locate = async () => {
    setLocBusy(true);
    setErr(null);
    try {
      const p = await getPosition();
      setLoc({ lat: p.lat, lng: p.lng, label: "Your current location" });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLocBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { user } = await api<{ user: PublicUser }>("/api/auth/signup", "POST", {
        role, name, email, password, accessCode, unit, skills, lat: loc?.lat, lng: loc?.lng,
      });
      await refresh();
      router.push(homeFor(user, next));
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 md:py-16">
      <h1 className="display text-6xl">Create an account</h1>
      <p className="mt-3 text-slate">You don&apos;t need one to ask for help. Accounts are for following requests, volunteering and responding.</p>

      <fieldset className="mt-8">
        <legend className="mb-3 text-sm font-semibold">I&apos;m joining as</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ROLES.map((r) => {
            const on = role === r.role;
            return (
              <button
                type="button"
                key={r.role}
                aria-pressed={on}
                onClick={() => setRole(r.role)}
                className={`flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-colors ${on ? "border-ink bg-white shadow-[inset_0_0_0_1px_var(--color-ink)]" : "border-frost bg-white/60 hover:border-slate"}`}
              >
                <span className="flex items-center gap-2 font-bold">
                  <r.icon className={`h-4 w-4 ${on ? "text-rescue" : "text-glacier"}`} />
                  {r.title}
                  {on && <Check className="ml-auto h-4 w-4" />}
                </span>
                <span className="text-sm leading-snug text-slate">{r.body}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">{role === "volunteer" ? "First name" : "Name"}</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={input} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Email</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={input} />
          </label>
        </div>
        <label className="block">
          <span className="mb-1.5 flex items-baseline gap-2 text-sm font-semibold">Password <span className="font-normal text-slate">At least 8 characters</span></span>
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className={input} />
        </label>

        {role === "responder" && (
          <div className="space-y-4 rounded-xl bg-ink p-5 text-white">
            <p className="flex items-center gap-2 font-bold"><KeyRound className="h-4 w-4 text-ice" /> Agency verification</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Agency access code</span>
                <input required value={accessCode} onChange={(e) => setAccessCode(e.target.value.toUpperCase())} className="w-full rounded-lg border border-night-line bg-night-2 px-3 py-2.5 uppercase tracking-wide outline-none focus:border-ice" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Unit or call sign</span>
                <input required value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Medic 12" className="w-full rounded-lg border border-night-line bg-night-2 px-3 py-2.5 outline-none placeholder:text-slate focus:border-ice" />
              </label>
            </div>
            <p className="text-sm text-ice">
              The code decides your service and what you can see. Demo codes: BUFFALO-EMS, BUFFALO-FIRE, BUFFALO-POLICE, BUFFALO-UTILITY, BUFFALO-ROADS, and BUFFALO-DISPATCH for dispatchers.
            </p>
          </div>
        )}

        {role === "volunteer" && (
          <div className="space-y-5">
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">How can you help?</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(SKILLS) as Skill[]).map((s) => {
                  const on = skills.includes(s);
                  return (
                    <button
                      type="button"
                      key={s}
                      aria-pressed={on}
                      onClick={() => setSkills(on ? skills.filter((x) => x !== s) : [...skills, s])}
                      className={`rounded-full border px-3.5 py-2 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-frost bg-white"}`}
                    >
                      {SKILLS[s].label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div>
              <p className="text-sm font-semibold">Where are you?</p>
              <p className="text-xs text-slate">Used to match nearby requests. Others only see it rounded to about 1 km.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={locate} className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold ${loc?.label === "Your current location" ? "border-ink bg-ink text-white" : "border-frost bg-white"}`}>
                  {locBusy ? <Spinner className="h-3.5 w-3.5" /> : <Crosshair className="h-4 w-4" />} Use my location
                </button>
                <button type="button" onClick={() => setLoc({ lat: area.lat, lng: area.lng, label: area.label })} className={`rounded-full border px-3.5 py-2 text-sm font-semibold ${loc && loc.label !== "Your current location" ? "border-ink bg-ink text-white" : "border-frost bg-white"}`}>
                  Use {area.label}
                </button>
              </div>
            </div>
          </div>
        )}

        {err && <p role="alert" className="text-sm font-semibold text-rescue-dark">{err}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-ink px-8 py-3 font-bold text-white disabled:opacity-60">
            {busy && <Spinner />} Create account
          </button>
          <span className="text-sm text-slate">
            Already have one? <Link href="/login" className="font-semibold text-ink underline underline-offset-2">Sign in</Link>
          </span>
        </div>
      </form>
    </div>
  );
}
