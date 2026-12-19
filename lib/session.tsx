"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { PublicUser, Volunteer } from "./types";

interface SessionCtx {
  user: PublicUser | null;
  volunteer: Volunteer | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  setVolunteer: (v: Volunteer) => void;
}

const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [volunteer, setVolunteer] = useState<Volunteer | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const j = await res.json();
      setUser(j.user ?? null);
      setVolunteer(j.volunteer ?? null);
    } catch {
      /* offline: keep whatever we had */
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setVolunteer(null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  return <Ctx.Provider value={{ user, volunteer, loading, refresh, signOut, setVolunteer }}>{children}</Ctx.Provider>;
}

export function useSession() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}

export const isStaffUser = (u: PublicUser | null) => !!u && (u.role === "responder" || u.role === "dispatcher");
