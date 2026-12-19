export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--color-ink)" />
      <path d="M4 18h6l2.5-7 4 13 3-9 1.5 3H28" fill="none" stroke="var(--color-rescue)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 22.5h24" stroke="var(--color-ice)" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

export function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className={`display text-[1.15rem] ${dark ? "text-white" : "text-ink"}`}>Frostline</span>
    </span>
  );
}
