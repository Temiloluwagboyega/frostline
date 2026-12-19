"use client";

/**
 * Alerts that reach people who aren't staring at the screen:
 * a system notification (when allowed), a short chime, a vibration and a
 * blinking tab title. Each degrades quietly when the browser can't do it.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export type AlertPermission = "granted" | "denied" | "default" | "unsupported";

export function alertPermission(): AlertPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export function useAlertPermission() {
  const [perm, setPerm] = useState<AlertPermission>("default");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value, read after mount
    setPerm(alertPermission());
  }, []);
  const ask = useCallback(async () => {
    if (alertPermission() === "unsupported") return;
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted") chime();
  }, []);
  return { perm, ask };
}

export function chime(urgent = false) {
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
    if (urgent) play(0.56, 880);
    setTimeout(() => ctx.close(), 1200);
  } catch {
    /* audio unavailable */
  }
}

let titleTimer: ReturnType<typeof setInterval> | null = null;
function blinkTitle(text: string) {
  if (typeof document === "undefined" || !document.hidden) return;
  const original = document.title;
  if (titleTimer) clearInterval(titleTimer);
  let on = false;
  titleTimer = setInterval(() => {
    on = !on;
    document.title = on ? `● ${text}` : original;
  }, 1000);
  const stop = () => {
    if (titleTimer) clearInterval(titleTimer);
    titleTimer = null;
    document.title = original;
    document.removeEventListener("visibilitychange", stop);
  };
  document.addEventListener("visibilitychange", stop);
}

export async function sendAlert(opts: { title: string; body: string; tag: string; url?: string; urgent?: boolean; sound?: boolean }) {
  if (opts.sound !== false) chime(opts.urgent);
  try {
    navigator.vibrate?.(opts.urgent ? [200, 100, 200, 100, 400] : [150, 80, 150]);
  } catch {
    /* no vibration */
  }
  blinkTitle(opts.title);
  if (alertPermission() !== "granted") return;
  const options: NotificationOptions = { body: opts.body, tag: opts.tag, icon: "/icon.svg", badge: "/icon.svg", data: { url: opts.url ?? location.pathname } };
  try {
    // Phones only show notifications through the service worker.
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(opts.title, options);
      return;
    }
    new Notification(opts.title, options);
  } catch {
    /* notifications blocked */
  }
}

/**
 * Calls `onChange(prev, next)` when `value` changes after the first load,
 * so opening a page never fires an alert for things you already know.
 */
export function useOnChange<T>(value: T | undefined, onChange: (prev: T, next: T) => void, key: (v: T) => string) {
  const last = useRef<string | null>(null);
  const prevVal = useRef<T | undefined>(undefined);
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  useEffect(() => {
    if (value === undefined) return;
    const k = key(value);
    if (last.current !== null && last.current !== k && prevVal.current !== undefined) cb.current(prevVal.current, value);
    last.current = k;
    prevVal.current = value;
  }, [value, key]);
}
