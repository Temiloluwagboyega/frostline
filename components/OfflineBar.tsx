"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { flushQueue, readQueue } from "@/lib/offline-queue";

export function OfflineBar() {
  const [online, setOnline] = useState(true);
  const [waiting, setWaiting] = useState(0);
  const [justSent, setJustSent] = useState(0);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const sync = async () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) {
        const sent = await flushQueue();
        const n = Object.keys(sent).length;
        if (n) {
          setJustSent(n);
          setTimeout(() => setJustSent(0), 6000);
        }
      }
      setWaiting(readQueue().length);
    };
    const count = () => setWaiting(readQueue().length);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    window.addEventListener("fl:queue", count);
    const t = setInterval(sync, 15000);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener("fl:queue", count);
      clearInterval(t);
    };
  }, []);

  if (online && !waiting && !justSent) return null;
  return (
    <div role="status" className={`z-[1200] px-4 py-2 text-center text-sm font-semibold ${justSent ? "bg-thaw text-white" : "bg-ink text-white"}`}>
      {justSent ? (
        <>Signal is back. {justSent === 1 ? "Your request was" : `${justSent} requests were`} sent to responders.</>
      ) : (
        <span className="inline-flex items-center gap-2">
          <WifiOff className="h-4 w-4" />
          {online ? "Sending saved requests…" : "No connection."}
          {waiting > 0 && ` ${waiting} request${waiting > 1 ? "s" : ""} saved on this phone and will send automatically.`}
          {!online && !waiting && " Guides and checklists still work offline."}
        </span>
      )}
    </div>
  );
}
