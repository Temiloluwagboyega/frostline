import Link from "next/link";

export const metadata = { title: "Offline" };

export default function Offline() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <h1 className="display text-4xl">No signal right now</h1>
      <p className="mt-4 text-lg text-slate">
        You can still fill in a help request. It stays on this phone and sends itself the moment you reconnect.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/sos" className="rounded-full bg-rescue px-5 py-3 font-bold text-white">Fill in a help request</Link>
        <Link href="/prepare" className="rounded-full border border-ink px-5 py-3 font-bold">Open safety guides</Link>
      </div>
      <p className="mt-10 rounded-[var(--radius-panel)] bg-white p-4 text-sm text-slate">
        If someone&apos;s life is in danger, call your local emergency number (911 in the US and Canada, 112 in Europe). Calls to
        emergency numbers often connect even when you have no data.
      </p>
    </div>
  );
}
