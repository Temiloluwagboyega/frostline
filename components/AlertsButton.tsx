"use client";

import { Bell, BellOff, BellRing } from "lucide-react";
import { useAlertPermission } from "@/lib/notify";

/** One tap to let Frostline alert you when something changes. */
export function AlertsButton({ what, dark = false }: { what: string; dark?: boolean }) {
  const { perm, ask } = useAlertPermission();
  if (perm === "unsupported") return null;
  const base = dark
    ? "border-night-line text-white/80 hover:bg-night-3"
    : "border-frost bg-white text-ink hover:bg-snow";
  if (perm === "granted")
    return (
      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${base}`}>
        <BellRing className="h-4 w-4 text-thaw" /> Alerts on
      </span>
    );
  if (perm === "denied")
    return (
      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${base}`} title="Allow notifications for this site in your browser settings">
        <BellOff className="h-4 w-4" /> Alerts blocked in browser settings
      </span>
    );
  return (
    <button onClick={ask} className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${base}`}>
      <Bell className="h-4 w-4" /> Alert me {what}
    </button>
  );
}
