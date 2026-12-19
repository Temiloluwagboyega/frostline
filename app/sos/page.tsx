import { Suspense } from "react";
import { SosFlow } from "@/components/sos/SosFlow";

export default function SosPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-10 text-slate">Loading…</div>}>
      <SosFlow />
    </Suspense>
  );
}
