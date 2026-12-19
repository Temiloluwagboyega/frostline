"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloudSnow, HeartHandshake, House, Map, ShieldCheck, Siren, Tent } from "lucide-react";
import { Wordmark } from "./Logo";
import { OfflineBar } from "./OfflineBar";
import { DrillBar } from "./DrillBar";

const NAV = [
  { href: "/", label: "Home", icon: House },
  { href: "/map", label: "Live map", icon: Map },
  { href: "/warm", label: "Warm places", icon: Tent },
  { href: "/prepare", label: "Prepare", icon: CloudSnow },
  { href: "/volunteer", label: "Volunteer", icon: HeartHandshake },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path.startsWith("/console")) return <>{children}</>;
  const fullBleed = path.startsWith("/map");
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <div className="flex min-h-dvh flex-col">
      <OfflineBar />
      <DrillBar />
      <header className="print:hidden sticky top-0 z-[1100] border-b border-frost bg-snow/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link href="/" aria-label="Frostline home">
            <Wordmark />
          </Link>
          <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
                  active(n.href) ? "bg-ink text-white" : "text-slate hover:bg-frost hover:text-ink"
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/console"
              className="hidden items-center gap-1.5 rounded-full border border-frost px-3 py-1.5 text-sm font-semibold text-ink hover:border-ink sm:flex"
            >
              <ShieldCheck className="h-4 w-4" /> Responder console
            </Link>
            <Link href="/sos" className="flex items-center gap-1.5 rounded-full bg-rescue px-4 py-1.5 text-sm font-bold text-white hover:bg-rescue-dark">
              <Siren className="h-4 w-4" /> Get help
            </Link>
          </div>
        </div>
      </header>

      <main className={fullBleed ? "relative flex-1" : "flex-1 pb-24 md:pb-10"}>{children}</main>

      {/* Mobile tab bar with SOS in the thumb's reach */}
      {!path.startsWith("/sos") && (
        <nav
          aria-label="Main"
          className="print:hidden fixed inset-x-0 bottom-0 z-[1100] border-t border-frost bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <div className="grid grid-cols-5 items-end">
            {[NAV[0], NAV[1]].map((n) => <Tab key={n.href} {...n} on={active(n.href)} />)}
            <Link href="/sos" className="-mt-6 flex flex-col items-center gap-1 pb-2" aria-label="Get help now">
              <span className="sos grid h-14 w-14 place-items-center rounded-full text-sm font-black text-white display">SOS</span>
            </Link>
            {[NAV[2], NAV[3]].map((n) => <Tab key={n.href} {...n} on={active(n.href)} />)}
          </div>
        </nav>
      )}
    </div>
  );
}

function Tab({ href, label, icon: Icon, on }: { href: string; label: string; icon: typeof House; on: boolean }) {
  return (
    <Link href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${on ? "text-ink" : "text-slate"}`}>
      <Icon className="h-5 w-5" strokeWidth={on ? 2.4 : 1.8} />
      {label}
    </Link>
  );
}
