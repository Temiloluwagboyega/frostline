"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertOctagon, Baby, Car, Check, ChevronLeft, Crosshair, Droplets, Flame, HeartPulse, Accessibility,
  MapPin, Minus, PackageOpen, PawPrint, Phone, Plus, Plug, Snowflake, TreePine, UserRoundSearch, Users, WifiOff, Zap, CircleHelp, Tent, Wind,
} from "lucide-react";
import { INCIDENT_TYPES, PRIORITY_META, VULNERABILITIES } from "@/lib/catalog";
import { windChill } from "@/lib/cold";
import { api, getPosition, useArea, weatherUrl } from "@/lib/client";
import { enqueue, rememberRequest } from "@/lib/offline-queue";
import { triage } from "@/lib/triage";
import { WHILE_YOU_WAIT } from "@/lib/guidance";
import type { Incident, IncidentType, Vulnerability, WeatherReport, WeatherSnapshot } from "@/lib/types";
import { LiveMap } from "@/components/map";
import { Spinner } from "@/components/ui";

const TYPE_ICONS: Record<IncidentType, typeof Car> = {
  medical_cold: HeartPulse,
  co_alarm: AlertOctagon,
  stranded_vehicle: Car,
  no_heat: Flame,
  power_outage: Zap,
  fall_injury: Accessibility,
  shelter_needed: Tent,
  road_blocked: TreePine,
  flooding: Droplets,
  wellness_check: UserRoundSearch,
  supplies: PackageOpen,
  other: CircleHelp,
};

const VULN_ICONS: Record<Vulnerability, typeof Car> = {
  elderly: Users,
  child: Baby,
  medical_device: Plug,
  disability: Accessibility,
  pregnant: HeartPulse,
  pet: PawPrint,
};

const ORDER: IncidentType[] = [
  "medical_cold", "co_alarm", "stranded_vehicle", "no_heat", "fall_injury", "power_outage",
  "shelter_needed", "wellness_check", "supplies", "flooding", "road_blocked", "other",
];

type Loc = { lat: number; lng: number; accuracy?: number; source: "gps" | "map" };

export function SosFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const { area, drill } = useArea();

  const initialType = params.get("type") as IncidentType | null;
  const [step, setStep] = useState(initialType && initialType in INCIDENT_TYPES ? 1 : 0);
  const [type, setType] = useState<IncidentType | null>(initialType && initialType in INCIDENT_TYPES ? initialType : null);
  const [people, setPeople] = useState(1);
  const [vulnerable, setVulnerable] = useState<Vulnerability[]>([]);
  const [outdoors, setOutdoors] = useState(false);
  const [hasHeat, setHasHeat] = useState(true);
  const [description, setDescription] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const [loc, setLoc] = useState<Loc | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [locErr, setLocErr] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot | undefined>();

  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);

  // Start locating right away: in an emergency every second counts.
  const locate = () => {
    setLocBusy(true);
    setLocErr(null);
    getPosition()
      .then((p) => setLoc({ ...p, source: "gps" }))
      .catch((e: Error) => {
        setLocErr(e.message);
        setLoc((l) => l ?? { lat: area.lat, lng: area.lng, source: "map" });
      })
      .finally(() => setLocBusy(false));
  };
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    locate();
    const saved = localStorage.getItem("fl:contact");
    if (saved) {
      try {
        const c = JSON.parse(saved);
        setName(c.name ?? "");
        setPhone(c.phone ?? "");
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Attach live weather to the request so the triage can use the wind chill.
  useEffect(() => {
    if (!loc) return;
    const t = setTimeout(() => {
      fetch(weatherUrl(loc.lat, loc.lng, drill))
        .then((r) => (r.ok ? r.json() : null))
        .then((w: WeatherReport | null) => {
          if (!w) return;
          setWeather({
            tempC: w.current.tempC,
            windKph: w.current.windKph,
            windChillC: windChill(w.current.tempC, w.current.windKph),
            snowfallCm: w.current.snowfallCm,
          });
        })
        .catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [loc?.lat, loc?.lng, drill]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sensible defaults from the type.
  const pickType = (t: IncidentType) => {
    setType(t);
    if (t === "stranded_vehicle" || t === "shelter_needed" || t === "fall_injury" || t === "road_blocked") setOutdoors(true);
    if (t === "no_heat" || t === "power_outage" || t === "shelter_needed") setHasHeat(false);
    setStep(1);
  };

  const preview = useMemo(
    () => (type ? triage({ type, description, people, vulnerable, outdoors, hasHeat, weather }) : null),
    [type, description, people, vulnerable, outdoors, hasHeat, weather],
  );

  const send = async (quick = false) => {
    const t: IncidentType = type ?? "other";
    const here = loc ?? { lat: area.lat, lng: area.lng, source: "map" as const };
    const payload = {
      type: t,
      description: quick && !description ? "Sent with one tap. No details given yet." : description,
      people,
      vulnerable,
      outdoors,
      hasHeat,
      lat: here.lat,
      lng: here.lng,
      address: address || (here.source === "gps" ? `GPS fix${loc?.accuracy ? `, ±${Math.round(loc.accuracy)} m` : ""}` : "Pin placed on map"),
      name,
      phone,
      weather,
      volunteerOk: true,
    };
    try { localStorage.setItem("fl:contact", JSON.stringify({ name, phone })); } catch {}
    setSendErr(null);

    if (!navigator.onLine) {
      enqueue(payload);
      setQueued(true);
      return;
    }
    setSending(true);
    try {
      const { incident, reporterToken } = await api<{ incident: Incident; reporterToken: string }>("/api/incidents", "POST", payload);
      rememberRequest(incident.id, incident.ref, reporterToken);
      router.push(`/track/${incident.id}?new=1`);
    } catch (e) {
      // Network failed mid-send: keep it safe on the phone.
      if (!navigator.onLine || (e as Error).message.includes("fetch")) {
        enqueue(payload);
        setQueued(true);
      } else setSendErr((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  if (queued) return <Queued type={type ?? "other"} />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:py-10">
      <div className="mb-6 flex items-center gap-3">
        {step > 0 && (
          <button onClick={() => setStep(step - 1)} className="grid h-9 w-9 place-items-center rounded-full border border-frost bg-white" aria-label="Back">
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <ol className="flex flex-1 gap-1.5" aria-label="Progress">
          {["What's happening", "Who's affected", "Where you are"].map((s, i) => (
            <li key={s} className="flex-1">
              <span className={`block h-1.5 rounded-full ${i <= step ? "bg-rescue" : "bg-frost"}`} />
              <span className={`mt-1.5 hidden text-xs font-semibold sm:block ${i === step ? "text-ink" : "text-slate"}`}>{s}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          {step === 0 && (
            <section>
              <h1 className="display text-4xl md:text-5xl">What&apos;s happening?</h1>
              <p className="mt-2 text-slate">Pick the closest match. You can add details next.</p>
              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ORDER.map((t) => {
                  const Icon = TYPE_ICONS[t];
                  const urgent = t === "medical_cold" || t === "co_alarm";
                  return (
                    <button
                      key={t}
                      onClick={() => pickType(t)}
                      className={`flex min-h-24 flex-col items-start gap-2 rounded-[var(--radius-panel)] border p-3 text-left transition-colors hover:border-ink ${
                        type === t ? "border-ink bg-white ring-2 ring-ink" : urgent ? "border-rescue/40 bg-white" : "border-frost bg-white"
                      }`}
                    >
                      <Icon className={`h-6 w-6 ${urgent ? "text-rescue" : "text-glacier"}`} />
                      <span className="font-bold leading-tight">{INCIDENT_TYPES[t].label}</span>
                      <span className="text-xs leading-snug text-slate">{INCIDENT_TYPES[t].hint}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-col gap-3 rounded-[var(--radius-panel)] bg-ink p-4 text-white sm:flex-row sm:items-center">
                <p className="flex-1 text-sm">
                  <b>Can&apos;t type right now?</b> Send your location straight away and add details later.
                </p>
                <button
                  onClick={() => send(true)}
                  disabled={sending}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-rescue px-5 py-2.5 font-bold hover:bg-rescue-dark disabled:opacity-60"
                >
                  {sending ? <Spinner /> : <MapPin className="h-4 w-4" />} Send my location now
                </button>
              </div>
              <EmergencyNumber />
            </section>
          )}

          {step === 1 && type && (
            <section className="space-y-7">
              <div>
                <h1 className="display text-4xl md:text-5xl">Who&apos;s affected?</h1>
                <p className="mt-2 text-slate">{INCIDENT_TYPES[type].label}. These answers decide how fast help is sent.</p>
              </div>

              <Field label="How many people need help?" group>
                <div className="flex items-center gap-3">
                  <Stepper onClick={() => setPeople(Math.max(0, people - 1))} label="Fewer people"><Minus className="h-5 w-5" /></Stepper>
                  <span className="display w-14 text-center text-4xl" aria-live="polite">{people}</span>
                  <Stepper onClick={() => setPeople(Math.min(50, people + 1))} label="More people"><Plus className="h-5 w-5" /></Stepper>
                </div>
              </Field>

              <Field label="Does this include…" hint="Choose all that apply" group>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(VULNERABILITIES) as Vulnerability[]).map((v) => {
                    const Icon = VULN_ICONS[v];
                    const on = vulnerable.includes(v);
                    return (
                      <button
                        key={v}
                        aria-pressed={on}
                        onClick={() => setVulnerable(on ? vulnerable.filter((x) => x !== v) : [...vulnerable, v])}
                        className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-frost bg-white"}`}
                      >
                        <Icon className="h-4 w-4" />
                        {VULNERABILITIES[v].label}
                        {on && <Check className="h-4 w-4" />}
                      </button>
                    );
                  })}
                </div>
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Toggle label="Outside or in a vehicle" on={outdoors} set={setOutdoors} icon={<Snowflake className="h-5 w-5" />} />
                <Toggle label="Has a working source of heat" on={hasHeat} set={setHasHeat} icon={<Flame className="h-5 w-5" />} />
              </div>

              <Field label="What's going on?" hint="Symptoms, how long, anything that's running out">
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  maxLength={1000}
                  placeholder={
                    type === "stranded_vehicle"
                      ? "e.g. Slid off the road an hour ago, fuel is low, two of us inside"
                      : type === "no_heat"
                        ? "e.g. Boiler broke last night, house is 9°C, my dad uses oxygen"
                        : "Tell responders what they need to know"
                  }
                  className="w-full rounded-[var(--radius-panel)] border border-frost bg-white p-3 text-base outline-none focus:border-ink"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Your name" hint="Optional">
                  <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" className="w-full rounded-[var(--radius-panel)] border border-frost bg-white p-3 outline-none focus:border-ink" />
                </Field>
                <Field label="Phone number" hint="So the crew can call you">
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" className="w-full rounded-[var(--radius-panel)] border border-frost bg-white p-3 outline-none focus:border-ink" />
                </Field>
              </div>

              <button onClick={() => setStep(2)} className="w-full rounded-full bg-ink py-3.5 font-bold text-white sm:w-auto sm:px-10">
                Next: confirm location
              </button>
            </section>
          )}

          {step === 2 && type && (
            <section className="space-y-5">
              <div>
                <h1 className="display text-4xl md:text-5xl">Where are you?</h1>
                <p className="mt-2 text-slate">Drag the pin or tap the map if it&apos;s not quite right.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <MapPin className="h-4 w-4 text-rescue" />
                  {locBusy
                    ? "Finding you…"
                    : loc?.source === "gps"
                      ? `GPS location${loc.accuracy ? `, accurate to about ${Math.round(loc.accuracy)} m` : ""}`
                      : "Pin placed by hand"}
                </span>
                <button onClick={locate} className="inline-flex items-center gap-1 font-semibold text-glacier hover:underline">
                  {locBusy ? <Spinner className="h-3 w-3" /> : <Crosshair className="h-3.5 w-3.5" />} Use GPS again
                </button>
              </div>
              {locErr && <p className="text-sm text-rescue-dark">{locErr}</p>}
              <div className="h-[46vh] min-h-72 overflow-hidden rounded-[var(--radius-panel)] border border-frost">
                <LiveMap
                  center={loc ?? area}
                  zoom={15}
                  pick={loc}
                  onPick={(p) => setLoc({ ...p, source: "map" })}
                  flyTo={loc ? { ...loc, zoom: 15, key: Math.round(loc.lat * 1e4) + Math.round(loc.lng * 1e4) } : null}
                />
              </div>
              <Field label="Landmark or address" hint="Optional, helps crews in deep snow">
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Northbound ramp, next to the blue gas station"
                  className="w-full rounded-[var(--radius-panel)] border border-frost bg-white p-3 outline-none focus:border-ink"
                />
              </Field>
              {sendErr && <p className="rounded-lg bg-rescue/10 p-3 text-sm font-semibold text-rescue-dark">{sendErr}</p>}
              <button
                onClick={() => send()}
                disabled={sending || !loc}
                className="sos sos-flat flex w-full items-center justify-center gap-2 rounded-full py-4 text-lg font-black text-white disabled:opacity-60"
              >
                {sending ? <Spinner className="h-5 w-5" /> : null}
                {sending ? "Sending…" : "Send for help"}
              </button>
              <EmergencyNumber />
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {preview && type ? (
            <TriagePreview score={preview.score} priority={preview.priority} reasons={preview.reasons} weather={weather} />
          ) : (
            <div className="rounded-[var(--radius-panel)] border border-dashed border-ice p-4 text-sm text-slate">
              As you answer, you&apos;ll see how urgent your request is and why. Responders see exactly the same thing.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function TriagePreview({ score, priority, reasons, weather }: { score: number; priority: keyof typeof PRIORITY_META; reasons: string[]; weather?: WeatherSnapshot }) {
  const m = PRIORITY_META[priority];
  return (
    <div className="rounded-[var(--radius-panel)] bg-ink p-4 text-white">
      <p className="text-sm text-ice">How responders will see this</p>
      <div className="mt-2 flex items-end gap-3">
        <span className="display text-6xl" style={{ color: m.color }} aria-live="polite">{score}</span>
        <span className="pb-1.5">
          <span className="block font-bold">{m.label} priority</span>
          <span className="block text-xs text-ice">out of 100</span>
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${score}%`, background: m.color }} />
      </div>
      <ul className="mt-4 space-y-1.5 text-sm">
        {reasons.map((r) => (
          <li key={r} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ice" />{r}</li>
        ))}
      </ul>
      {weather && (
        <p className="mt-4 flex items-center gap-1.5 border-t border-white/10 pt-3 text-xs text-ice">
          <Wind className="h-3.5 w-3.5" /> Live weather attached: {Math.round(weather.tempC)}°C, wind chill {Math.round(weather.windChillC)}°C
        </p>
      )}
    </div>
  );
}

function Queued({ type }: { type: IncidentType }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-center gap-3 text-rescue">
        <WifiOff className="h-7 w-7" />
        <span className="font-bold">No connection</span>
      </div>
      <h1 className="display mt-3 text-4xl">Your request is saved on this phone</h1>
      <p className="mt-3 text-lg text-slate">
        It will send itself the moment you get signal. Keep this page open if you can. Moving to higher ground or near a window can help.
      </p>
      <EmergencyNumber strong />
      <h2 className="mt-8 font-bold">While you wait</h2>
      <ul className="mt-3 space-y-2">
        {WHILE_YOU_WAIT[type].map((t) => (
          <li key={t} className="flex gap-3 rounded-lg bg-white p-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-thaw" />{t}</li>
        ))}
      </ul>
    </div>
  );
}

function EmergencyNumber({ strong = false }: { strong?: boolean }) {
  return (
    <p className={`mt-5 flex items-start gap-2 text-sm ${strong ? "rounded-[var(--radius-panel)] bg-white p-4 font-semibold" : "text-slate"}`}>
      <Phone className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        If someone&apos;s life is in danger, also call <a href="tel:911" className="font-bold text-ink underline">911</a> (US, Canada) or{" "}
        <a href="tel:112" className="font-bold text-ink underline">112</a> (Europe). Emergency calls often connect even with no data.
      </span>
    </p>
  );
}

function Field({ label, hint, children, group = false }: { label: string; hint?: string; children: React.ReactNode; group?: boolean }) {
  // A set of buttons is a labelled group, not a <label>: a label would hand its
  // text to the first button and clicking the question would press that button.
  if (group) {
    const id = `f-${label.replace(/\W+/g, "-").toLowerCase()}`;
    return (
      <div role="group" aria-labelledby={id} className="block">
        <span id={id} className="mb-2 flex items-baseline gap-2">
          <span className="font-bold">{label}</span>
          {hint && <span className="text-sm text-slate">{hint}</span>}
        </span>
        {children}
      </div>
    );
  }
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline gap-2">
        <span className="font-bold">{label}</span>
        {hint && <span className="text-sm text-slate">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function Stepper({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="grid h-12 w-12 place-items-center rounded-full border border-frost bg-white hover:border-ink">
      {children}
    </button>
  );
}

function Toggle({ label, on, set, icon }: { label: string; on: boolean; set: (v: boolean) => void; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => set(!on)}
      className={`flex items-center gap-3 rounded-[var(--radius-panel)] border p-3 text-left font-semibold ${on ? "border-ink bg-white" : "border-frost bg-white/60"}`}
    >
      <span className={on ? "text-glacier" : "text-slate"}>{icon}</span>
      <span className="flex-1">{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${on ? "bg-ink" : "bg-frost"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : "translate-x-0.5"}`} />
      </span>
    </button>
  );
}
