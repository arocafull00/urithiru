"use client";
import { createContext, useContext, useEffect } from "react";
import useSWR from "swr";
import { useDashboard } from "@/stores/dashboard";
import type { Dashboard, Session } from "@/lib/types";

export const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Sesión no disponible.");
  return session;
}

export function useTeam() {
  const session = useSession();
  const stored = useDashboard((state) => state.team);
  return stored || session.defaultTeamId;
}

export function useDashboardData() {
  const session = useSession();
  const team = useTeam();
  const period = useDashboard((state) => state.period);
  const key = `${session.userId}:${team}:${period}`;
  const snapshot = useDashboard((state) => state.snapshots[key]);
  const swr = useSWR<Dashboard>(
    session.vercel
      ? [`/api/dashboard?period=${period}&team=${team}`, session.userId]
      : null,
    {
      fallbackData: snapshot,
      keepPreviousData: false,
      dedupingInterval: 300000,
    },
  );
  useEffect(() => {
    if (swr.data) useDashboard.getState().remember(key, swr.data);
  }, [swr.data, key]);
  return {
    ...swr,
    data: snapshot ?? swr.data,
    session,
    team,
    period,
  };
}
