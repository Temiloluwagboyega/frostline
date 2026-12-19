"use client";

import { Accessibility, Baby, Heart, HeartPulse, PawPrint, UserRound } from "lucide-react";
import { VULNERABILITIES } from "@/lib/catalog";
import type { Incident, Status, Vulnerability } from "@/lib/types";

export interface Unit {
  name: string;
  service: string;
}

export const SERVICES = ["EMS", "Fire", "Police", "Search and rescue", "Utility crew", "Public works"];

const VULN_ICON: Record<Vulnerability, typeof Baby> = {
  elderly: UserRound,
  child: Baby,
  medical_device: HeartPulse,
  disability: Accessibility,
  pregnant: Heart,
  pet: PawPrint,
};

export function VulnIcons({ list, className = "h-3.5 w-3.5" }: { list: Vulnerability[]; className?: string }) {
  if (!list.length) return null;
  return (
    <span className="inline-flex items-center gap-1 text-ice">
      {list.map((v) => {
        const Icon = VULN_ICON[v];
        return (
          <span key={v} title={VULNERABILITIES[v].label}>
            <Icon className={className} aria-label={VULNERABILITIES[v].label} />
          </span>
        );
      })}
    </span>
  );
}

export const STATUS_ORDER: Record<Status, number> = {
  reported: 0,
  assigned: 1,
  en_route: 2,
  on_scene: 3,
  resolved: 4,
  cancelled: 5,
};

export const isOpen = (i: Incident) => i.status !== "resolved" && i.status !== "cancelled";

/** Minutes from the report to the first time someone took it. */
export function minutesToAssign(i: Incident): number | null {
  const first = i.timeline[0];
  const taken = i.timeline.find((t) => t.status && t.status !== "reported");
  if (!first || !taken) return null;
  return Math.max(0, (new Date(taken.at).getTime() - new Date(first.at).getTime()) / 60000);
}

export function beep() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const play = (at: number, freq: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.22);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + at);
      o.stop(ctx.currentTime + at + 0.25);
    };
    play(0, 880);
    play(0.28, 1175);
    setTimeout(() => ctx.close(), 900);
  } catch {
    /* audio unavailable */
  }
}
