"use client";

import { useState } from "react";
import { CloudSnow, Thermometer, Wind } from "lucide-react";
import { useArea, useWeather } from "@/lib/client";
import { frostbiteMinutes, windChill } from "@/lib/cold";
import { WEAR_BY_BAND } from "@/lib/prepare-content";

const toF = (c: number) => Math.round((c * 9) / 5 + 32);
const fromF = (f: number) => ((f - 32) * 5) / 9;
const toMph = (k: number) => Math.round(k / 1.609);

function band(wc: number) {
  if (wc <= -55) return { label: "Extreme danger", tone: "var(--color-rescue)", text: "Exposed skin can freeze in under 2 minutes." };
  if (wc <= -48) return { label: "Extreme danger", tone: "var(--color-rescue)", text: "Exposed skin can freeze in 2 to 5 minutes." };
  if (wc <= -40) return { label: "Very high risk", tone: "var(--color-rescue)", text: "Exposed skin can freeze in 5 to 10 minutes." };
  if (wc <= -28) return { label: "High risk", tone: "var(--color-amber)", text: "Exposed skin can freeze in 10 to 30 minutes." };
  if (wc <= -10) return { label: "Moderate risk", tone: "var(--color-glacier)", text: "Uncomfortable. Hypothermia is possible if you're outside a long time without protection." };
  return { label: "Low risk", tone: "var(--color-thaw)", text: "Low risk of frostbite for most people." };
}

export function ColdCalculator() {
  const { area } = useArea();
  const { data: weather } = useWeather(area.lat, area.lng);
  // Manual values win; until the user moves a slider we follow live weather.
  const [manual, setManual] = useState<{ tempC: number; wind: number } | null>(null);
  const [fahrenheit, setFahrenheit] = useState(false);
  const live = weather ? { tempC: Math.round(weather.current.tempC), wind: Math.round(weather.current.windKph) } : null;
  const { tempC, wind } = manual ?? live ?? { tempC: -15, wind: 30 };
  const setTempC = (t: number) => setManual({ tempC: t, wind });
  const setWind = (w: number) => setManual({ tempC, wind: w });
  const useCurrent = () => setManual(null);

  const wc = windChill(tempC, wind);
  const mins = frostbiteMinutes(wc);
  const b = band(wc);
  const wear = WEAR_BY_BAND.find((w) => wc <= w.max)!.wear;
  const shown = (c: number) => (fahrenheit ? `${toF(c)}°F` : `${Math.round(c)}°C`);

  return (
    <div className="grid gap-6 rounded-[var(--radius-panel)] border border-frost bg-white p-5 sm:p-6 md:grid-cols-2">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Units" className="inline-flex rounded-full bg-frost p-0.5 text-sm font-semibold">
            {[false, true].map((f) => (
              <button
                key={String(f)}
                type="button"
                aria-pressed={fahrenheit === f}
                onClick={() => setFahrenheit(f)}
                className={`rounded-full px-3 py-1 ${fahrenheit === f ? "bg-ink text-white" : "text-slate"}`}
              >
                {f ? "°F, mph" : "°C, km/h"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={useCurrent}
            disabled={!weather}
            className="inline-flex items-center gap-1.5 rounded-full border border-frost px-3 py-1 text-sm font-semibold hover:border-ink disabled:opacity-50"
          >
            <CloudSnow className="h-4 w-4" aria-hidden />
            {weather ? `Use current weather in ${weather.place ?? area.label}` : "Live weather unavailable"}
          </button>
        </div>

        <Slider
          id="calc-temp"
          icon={<Thermometer className="h-4 w-4" aria-hidden />}
          label="Air temperature"
          value={fahrenheit ? toF(tempC) : tempC}
          min={fahrenheit ? -58 : -50}
          max={fahrenheit ? 50 : 10}
          unit={fahrenheit ? "°F" : "°C"}
          onChange={(v) => { setTempC(fahrenheit ? Math.round(fromF(v) * 10) / 10 : v); }}
        />
        <Slider
          id="calc-wind"
          icon={<Wind className="h-4 w-4" aria-hidden />}
          label="Wind speed"
          value={fahrenheit ? toMph(wind) : wind}
          min={0}
          max={fahrenheit ? 62 : 100}
          unit={fahrenheit ? "mph" : "km/h"}
          onChange={(v) => { setWind(fahrenheit ? Math.round(v * 1.609) : v); }}
        />
      </div>

      <div aria-live="polite" className="rounded-[var(--radius-panel)] bg-snow p-5">
        <p className="text-sm font-semibold text-slate">Feels like</p>
        <p className="display mt-1 text-6xl">{shown(wc)}</p>
        <p className="mt-4 flex items-center gap-2 font-bold">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.tone }} aria-hidden />
          {b.label}
        </p>
        <p className="mt-1 text-sm">
          {mins ? (
            <>Frostbite possible in about <strong>{mins} minutes</strong>. {b.text}</>
          ) : (
            b.text
          )}
        </p>
        <p className="mt-4 text-sm font-bold">What to wear</p>
        <p className="mt-1 text-sm text-slate">{wear}</p>
        <p className="mt-4 text-xs text-slate">Wind chill uses the Environment Canada and US National Weather Service formula. Wet skin, tiredness and poor circulation make it worse.</p>
      </div>
    </div>
  );
}

function Slider(props: { id: string; icon: React.ReactNode; label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={props.id} className="flex items-center gap-2 font-semibold">
          {props.icon} {props.label}
        </label>
        <span className="flex items-center gap-1">
          <input
            type="number"
            aria-label={`${props.label} in ${props.unit}`}
            value={Math.round(props.value)}
            min={props.min}
            max={props.max}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) props.onChange(Math.max(props.min, Math.min(props.max, n)));
            }}
            className="w-20 rounded-md border border-frost px-2 py-1 text-right font-semibold"
          />
          <span className="w-10 text-sm text-slate">{props.unit}</span>
        </span>
      </div>
      <input
        id={props.id}
        type="range"
        min={props.min}
        max={props.max}
        value={Math.round(props.value)}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="mt-2 w-full accent-glacier"
      />
    </div>
  );
}
