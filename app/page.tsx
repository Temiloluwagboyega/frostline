"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowUpRight, Car, Crosshair, HeartHandshake, MapPin, ShieldCheck, Snowflake, Tent, Wind } from "lucide-react";
import { describeCode, distanceKm, formatKm } from "@/lib/cold";
import { PRIORITY_META } from "@/lib/catalog";
import { useArea, usePoll, useWeather } from "@/lib/client";
import { myRequests } from "@/lib/offline-queue";
import type { Hazard, Incident, Shelter, WeatherReport } from "@/lib/types";
import { Panel, Spinner, StatusPill } from "@/components/ui";
import { DrillToggle } from "@/components/DrillBar";
import { useAllShelters, useLiveShelters } from "@/lib/live-shelters";

export default function Home() {
  const { area, locating, locError, useMyLocation, useDemo } = useArea();
  const { data: wx, error: wxError } = useWeather(area.lat, area.lng);
  const { data: inc } = usePoll<{ incidents: Incident[] }>("/api/incidents", 8000);
  const { data: sh } = usePoll<{ shelters: Shelter[] }>("/api/shelters", 15000);
  const live = useLiveShelters(area);
  const allShelters = useAllShelters(sh?.shelters, live.shelters);
  const { data: hz } = usePoll<{ hazards: Hazard[] }>("/api/hazards", 15000);
  const [mine, setMine] = useState<{ id: string; ref: string }[]>([]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMine(myRequests()), []);

  const near = (p: { lat: number; lng: number }) => distanceKm(area, p) <= 15;
  const open = (inc?.incidents ?? []).filter((i) => i.status !== "resolved" && i.status !== "cancelled" && near(i));
  const shelters = allShelters
    .filter((s) => s.status === "open")
    .map((s) => ({ ...s, km: distanceKm(area, s) }))
    .sort((a, b) => a.km - b.km);
  const hazards = (hz?.hazards ?? []).filter((h) => near(h) && h.kind !== "plowed");
  const myLive = mine.map((m) => inc?.incidents.find((i) => i.id === m.id)).filter(Boolean) as Incident[];

  return (
    <div>
      {/* Hero: the reading for where you are, and the button. */}
      <section className="frost-grid border-b border-frost">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 md:grid-cols-[1.35fr_1fr] md:py-14">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <MapPin className="h-4 w-4 text-glacier" />
                {wx?.place ?? area.label}
              </span>
              <span className="text-slate">{area.mode === "demo" ? "Demo city" : "Live from your location"}</span>
              <span className="text-frost">|</span>
              {area.mode === "demo" ? (
                <button onClick={useMyLocation} className="inline-flex items-center gap-1 font-semibold text-glacier hover:underline">
                  {locating ? <Spinner className="h-3 w-3" /> : <Crosshair className="h-3.5 w-3.5" />} Use my location
                </button>
              ) : (
                <button onClick={useDemo} className="font-semibold text-glacier hover:underline">Switch to demo city</button>
              )}
              <span className="ml-auto"><DrillToggle /></span>
            </div>
            {locError && <p className="mt-2 text-sm text-rescue-dark">{locError}</p>}

            <Reading wx={wx} error={wxError} />
          </div>

          <div className="flex flex-col items-center justify-center gap-5 md:items-end">
            <Link
              href="/sos"
              className="sos grid aspect-square w-56 place-items-center rounded-full text-center text-white md:w-64"
              aria-label="Get help now"
            >
              <span>
                <span className="display block text-6xl">SOS</span>
                <span className="mt-1 block text-sm font-semibold opacity-90">Get help now</span>
              </span>
            </Link>
            <p className="max-w-64 text-center text-sm text-slate md:text-right">
              Shares your location, triages your request and puts it in front of responders and nearby volunteers. Works with no signal too.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        {wx && wx.alerts.length > 0 && <Alerts wx={wx} />}

        {myLive.length > 0 && (
          <Panel className="p-4">
            <h2 className="font-bold">Your requests</h2>
            <ul className="mt-2 divide-y divide-frost">
              {myLive.map((i) => (
                <li key={i.id}>
                  <Link href={`/track/${i.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-glacier">
                    <span className="font-semibold">{i.ref}</span>
                    <StatusPill status={i.status} />
                    <span className="ml-auto text-sm text-slate">Track</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {wx && <Forecast wx={wx} />}

        <section aria-labelledby="near" className="grid gap-6 md:grid-cols-3">
          <h2 id="near" className="sr-only">Around you</h2>
          <NearCard
            href="/map"
            icon={<AlertTriangle className="h-5 w-5" />}
            title={`${open.length} open request${open.length === 1 ? "" : "s"} nearby`}
            body={
              open.length
                ? `${open.filter((i) => i.priority === "critical").length} critical. ${open.filter((i) => !i.assignee).length} still waiting for someone.`
                : "Nothing reported within 15 km."
            }
            accent={open.some((i) => i.priority === "critical") ? PRIORITY_META.critical.color : undefined}
          />
          <NearCard
            href="/warm"
            icon={<Tent className="h-5 w-5" />}
            title={shelters[0] ? shelters[0].name : "Warm places"}
            body={
              shelters[0]
                ? `Closest open warm place, ${formatKm(shelters[0].km)} away ${shelters[0].capacityKnown === false ? "(call ahead for space)" : `with ${shelters[0].capacity - shelters[0].occupancy} spaces free`}. ${shelters.length - 1} more open.`
                : "No open warm places listed yet. You can add one."
            }
          />
          <NearCard
            href="/map"
            icon={<Car className="h-5 w-5" />}
            title={`${hazards.length} road hazard${hazards.length === 1 ? "" : "s"}`}
            body={hazards.length ? `Latest: ${hazards[0].note || hazards[0].kind}.` : "No hazards reported. Tell others if you see one."}
          />
        </section>

        <HowItWorks />
      </div>
    </div>
  );
}

function Reading({ wx, error }: { wx: WeatherReport | null; error: string | null }) {
  if (error && !wx) return <p className="mt-10 text-slate">Live weather is unavailable right now. {error}</p>;
  if (!wx)
    return (
      <div className="mt-8 space-y-3" aria-busy>
        <div className="h-28 w-64 animate-pulse rounded-lg bg-frost" />
        <div className="h-5 w-80 animate-pulse rounded bg-frost" />
      </div>
    );
  const c = wx.current;
  const riskColor = PRIORITY_META[wx.risk.level].color;
  return (
    <div className="mt-6">
      <p className="text-sm font-semibold text-slate">Feels like</p>
      <p className="display text-[clamp(5.5rem,17vw,10.5rem)] leading-none text-ink" aria-live="polite">
        {Math.round(c.feelsC)}
        <span className="align-top text-[0.45em]">°C</span>
      </p>
      <p className="mt-3 max-w-xl text-xl font-semibold leading-snug md:text-2xl">
        {wx.frostbiteMinutes ? (
          <>Exposed skin can freeze in {wx.frostbiteMinutes} minutes out there.</>
        ) : (
          <>{wx.risk.summary}</>
        )}
      </p>
      <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Stat icon={<Snowflake className="h-4 w-4" />} label="Air" value={`${Math.round(c.tempC)}°C, ${describeCode(c.code).toLowerCase()}`} />
        <Stat icon={<Wind className="h-4 w-4" />} label="Wind" value={`${Math.round(c.windKph)} km/h, gusts ${Math.round(c.gustKph)}`} />
        <Stat label="Snow on ground" value={`${c.snowDepthCm} cm`} />
        <Stat
          label="Risk"
          value={
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: riskColor }} />
              {wx.risk.label}
            </span>
          }
        />
      </dl>
    </div>
  );
}

function Stat({ icon, label, value }: { icon?: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      {icon && <span className="text-glacier">{icon}</span>}
      <dt className="text-slate">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function Alerts({ wx }: { wx: WeatherReport }) {
  return (
    <section aria-label="Weather warnings" className="space-y-3">
      {wx.alerts.slice(0, 3).map((a) => (
        <details key={a.id} className="group rounded-[var(--radius-panel)] border-l-4 border-rescue bg-white p-4">
          <summary className="flex cursor-pointer list-none items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rescue" />
            <span className="flex-1">
              <span className="block font-bold">{a.event}</span>
              <span className="block text-sm text-slate">{a.headline}</span>
            </span>
            <span className="text-sm font-semibold text-glacier group-open:hidden">Read</span>
          </summary>
          <div className="mt-3 space-y-2 whitespace-pre-line pl-8 text-sm leading-relaxed">
            <p>{a.description}</p>
            {a.instruction && <p className="font-semibold">{a.instruction}</p>}
            <p className="text-xs text-slate">{a.source === "nws" ? "Source: US National Weather Service" : "Raised by Frostline from the forecast"}</p>
          </div>
        </details>
      ))}
    </section>
  );
}

function Forecast({ wx }: { wx: WeatherReport }) {
  const maxSnow = Math.max(0.5, ...wx.hourly.map((h) => h.snowfallCm));
  const temps = wx.hourly.map((h) => h.tempC);
  const tMin = Math.min(...temps), tMax = Math.max(...temps);
  const W = 600, H = 120;
  const x = (i: number) => 12 + (i / Math.max(1, wx.hourly.length - 1)) * (W - 24);
  const y = (t: number) => 20 + (1 - (t - tMin) / Math.max(1, tMax - tMin)) * (H - 52);
  const line = wx.hourly.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(h.tempC).toFixed(1)}`).join(" ");
  const total = wx.hourly.reduce((s, h) => s + h.snowfallCm, 0);

  return (
    <section aria-labelledby="fc" className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
      <Panel className="p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="fc" className="font-bold">Next 24 hours</h2>
          <span className="text-sm text-slate">{total > 0 ? `${total.toFixed(1)} cm of snow expected` : "No snow expected"}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-32 w-full" role="img" aria-label={`Temperature from ${Math.round(tMin)} to ${Math.round(tMax)} degrees, ${total.toFixed(1)} cm of snow`}>
          {wx.hourly.map((h, i) => {
            const bh = (h.snowfallCm / maxSnow) * 34;
            return <rect key={h.time} x={x(i) - 8} y={H - 18 - bh} width={16} height={bh} rx={3} fill="var(--color-ice)" />;
          })}
          <path d={line} fill="none" stroke="var(--color-ink)" strokeWidth={2.5} strokeLinejoin="round" />
          {wx.hourly.map((h, i) =>
            i % 4 === 0 ? (
              <g key={h.time}>
                <text x={x(i)} y={y(h.tempC) - 8} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-ink)">{Math.round(h.tempC)}°</text>
                <text x={x(i)} y={H - 2} textAnchor="middle" fontSize="11" fill="var(--color-slate)">
                  {new Date(h.time).toLocaleTimeString([], { hour: "numeric" })}
                </text>
              </g>
            ) : null,
          )}
        </svg>
        <p className="mt-1 text-xs text-slate">Line shows temperature. Blue bars show snowfall per hour.</p>
      </Panel>
      <Panel className="p-4">
        <h2 className="font-bold">5 days</h2>
        <ul className="mt-2 divide-y divide-frost">
          {wx.daily.map((d, i) => (
            <li key={d.date} className="flex items-center gap-3 py-2 text-sm">
              <span className="w-12 font-semibold">{i === 0 ? "Today" : new Date(d.date + "T12:00").toLocaleDateString([], { weekday: "short" })}</span>
              <span className="flex-1 text-slate">{describeCode(d.code)}</span>
              {d.snowCm > 0 && <span className="text-glacier">{d.snowCm.toFixed(0)} cm</span>}
              <span className="w-20 text-right font-semibold">
                {Math.round(d.minC)}° / {Math.round(d.maxC)}°
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </section>
  );
}

function NearCard({ href, icon, title, body, accent }: { href: string; icon: React.ReactNode; title: string; body: string; accent?: string }) {
  return (
    <Link href={href} className="group flex flex-col gap-2 border-t-2 border-ink pt-3 hover:border-glacier" style={accent ? { borderColor: accent } : undefined}>
      <span className="flex items-center gap-2 font-bold">
        <span className="text-glacier">{icon}</span>
        {title}
        <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-slate transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
      <span className="text-sm text-slate">{body}</span>
    </Link>
  );
}

function HowItWorks() {
  const steps = [
    { who: "Resident", text: "A driver is stuck in a drift at night. They press SOS. Their location, the wind chill and who's with them are attached." },
    { who: "Frostline", text: "The request is scored from 0 to 100 with every reason shown: exposed outdoors +10, wind chill −31°C +12, low fuel +10." },
    { who: "Responders", text: "It jumps to the top of the console queue. A unit takes it and sets an ETA. Simple jobs go to volunteers with the right kit." },
    { who: "Resident", text: "The driver watches help get closer, messages the crew, and sees what to do while they wait." },
  ];
  return (
    <section aria-labelledby="how" className="grid gap-6 border-t border-frost pt-8 md:grid-cols-[1fr_2fr]">
      <div>
        <h2 id="how" className="display text-3xl">One request, start to finish</h2>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Link href="/console" className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 font-semibold text-white">
            <ShieldCheck className="h-4 w-4" /> Open the responder console
          </Link>
          <Link href="/volunteer" className="inline-flex items-center gap-1.5 rounded-full border border-ink px-3 py-1.5 font-semibold">
            <HeartHandshake className="h-4 w-4" /> Volunteer
          </Link>
        </div>
      </div>
      <ol className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="display grid h-8 w-8 shrink-0 place-items-center rounded-full bg-frost text-sm">{i + 1}</span>
            <span>
              <span className="block font-bold">{s.who}</span>
              <span className="text-sm text-slate">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
