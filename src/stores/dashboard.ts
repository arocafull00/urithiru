"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_LEAD_TOWNS, type Lead, type LeadRange, type LeadScan } from "@/lib/leads";
import type {
  Dashboard,
  Session,
  Period,
  UsersResult,
  Transcript,
} from "@/lib/types";

const CACHE_LIMIT = 40;
type State = {
  session: Session | null;
  snapshots: Record<string, Dashboard>;
  cache: Record<string, unknown>;
  userSnapshots: Record<string, UsersResult>;
  usersProject: string;
  period: Period;
  team: string;
  favorites: string[];
  transcripts: Transcript[];
  leads: Lead[];
  leadRejected: string[];
  leadScan: LeadScan | null;
  leadTowns: string[];
  leadRange: LeadRange;
  leadGroups: string[];
  patch: (
    state: Partial<
      Omit<
        State,
        | "patch"
        | "remember"
        | "rememberUsers"
        | "rememberCache"
        | "clear"
        | "favorite"
        | "addTranscript"
        | "removeTranscript"
        | "addLeads"
        | "updateLead"
        | "rejectLeads"
      >
    >,
  ) => void;
  remember: (key: string, data: Dashboard) => void;
  rememberUsers: (key: string, data: UsersResult) => void;
  rememberCache: (key: string, data: unknown) => void;
  clear: () => void;
  favorite: (id: string) => void;
  addTranscript: (transcript: Transcript) => void;
  removeTranscript: (id: string) => void;
  addLeads: (leads: Lead[]) => void;
  updateLead: (id: string, patch: Partial<Lead>) => void;
  rejectLeads: (ids: string[]) => void;
};
const initial = {
  session: null,
  snapshots: {},
  cache: {} as Record<string, unknown>,
  userSnapshots: {} as Record<string, UsersResult>,
  usersProject: "",
  period: 7 as Period,
  team: "",
  favorites: [] as string[],
  transcripts: [] as Transcript[],
  leads: [] as Lead[],
  leadRejected: [] as string[],
  leadScan: null as LeadScan | null,
  leadTowns: DEFAULT_LEAD_TOWNS,
  leadRange: "m3" as LeadRange,
  leadGroups: [] as string[],
};
const KEPT_ON_MIGRATE = [
  "session",
  "usersProject",
  "period",
  "team",
  "favorites",
  "transcripts",
  "leads",
  "leadRejected",
  "leadScan",
  "leadTowns",
  "leadRange",
  "leadGroups",
];
export const useDashboard = create<State>()(
  persist(
    (set) => ({
      ...initial,
      patch: (state) => set(state),
      rememberCache: (key, data) =>
        set((state) => {
          if (JSON.stringify(state.cache[key]) === JSON.stringify(data))
            return state;
          return {
            cache: Object.fromEntries([
              ...Object.entries(state.cache)
                .filter(([k]) => k !== key)
                .slice(1 - CACHE_LIMIT),
              [key, data],
            ]),
          };
        }),
      rememberUsers: (key, data) =>
        set((state) => {
          const previous = state.userSnapshots[key];
          if (
            previous === data ||
            JSON.stringify(previous) === JSON.stringify(data)
          )
            return state;
          const oldUsers = new Map(
            previous?.users.map((user) => [user.id, user]),
          );
          const users =
            JSON.stringify(previous?.users) === JSON.stringify(data.users)
              ? previous!.users
              : data.users.map((user) => {
                  const old = oldUsers.get(user.id);
                  return old && JSON.stringify(old) === JSON.stringify(user)
                    ? old
                    : user;
                });
          return {
            userSnapshots: Object.fromEntries([
              ...Object.entries(state.userSnapshots)
                .filter(([k]) => k !== key)
                .slice(-19),
              [key, { ...data, users }],
            ]),
          };
        }),
      remember: (key, data) =>
        set((state) => {
          const previous = state.snapshots[key];
          if (
            previous === data ||
            (previous && JSON.stringify(previous) === JSON.stringify(data))
          )
            return state;
          // Preserve component references when only the fetch timestamp changed.
          const projects = data.projects.map((p) => {
            const old = previous?.projects.find((item) => item.id === p.id);
            const next =
              p.analyticsError && !p.analytics && old?.analytics
                ? { ...p, analytics: old.analytics }
                : p;
            return old && JSON.stringify(old) === JSON.stringify(next)
              ? old
              : next;
          });
          return {
            snapshots: Object.fromEntries([
              ...Object.entries(state.snapshots)
                .filter(([k]) => k !== key)
                .slice(-3),
              [key, { ...data, projects }],
            ]),
          };
        }),
      favorite: (id) =>
        set((state) => ({
          favorites: state.favorites.includes(id)
            ? state.favorites.filter((i) => i !== id)
            : [...state.favorites, id],
        })),
      addTranscript: (transcript) =>
        set((state) => ({
          transcripts: [
            transcript,
            ...state.transcripts.filter((t) => t.id !== transcript.id),
          ].slice(0, 300),
        })),
      removeTranscript: (id) =>
        set((state) => ({
          transcripts: state.transcripts.filter((t) => t.id !== id),
        })),
      addLeads: (leads) =>
        set((state) => {
          const known = new Set(state.leads.map((l) => l.id));
          return { leads: [...leads.filter((l) => !known.has(l.id)), ...state.leads].slice(0, 1000) };
        }),
      updateLead: (id, patch) =>
        set((state) => ({
          leads: state.leads.map((l) => (l.id === id ? { ...l, ...patch } : l)),
        })),
      rejectLeads: (ids) =>
        set((state) => {
          const drop = new Set(ids);
          return {
            leads: state.leads.filter((l) => !drop.has(l.id)),
            leadRejected: [...ids, ...state.leadRejected.filter((id) => !drop.has(id))].slice(0, 4000),
          };
        }),
      clear: () => set(initial),
    }),
    {
      name: "centralita-v1",
      version: 2,
      migrate: (persisted) => {
        const old = (persisted ?? {}) as Record<string, unknown>;
        return Object.fromEntries(
          KEPT_ON_MIGRATE.filter((key) => key in old).map((key) => [
            key,
            old[key],
          ]),
        );
      },
      partialize: (state) => ({
        session: state.session,
        snapshots: state.snapshots,
        cache: state.cache,
        usersProject: state.usersProject,
        period: state.period,
        team: state.team,
        favorites: state.favorites,
        transcripts: state.transcripts,
        leads: state.leads,
        leadRejected: state.leadRejected,
        leadScan: state.leadScan,
        leadTowns: state.leadTowns,
        leadRange: state.leadRange,
        leadGroups: state.leadGroups,
      }),
      skipHydration: true,
    },
  ),
);

export async function clearPrivateCache() {
  useDashboard.getState().clear();
  useDashboard.persist.clearStorage();
  if (typeof window !== "undefined") {
    localStorage.removeItem("centralita-theme");
    if ("caches" in window)
      await Promise.all(
        (await caches.keys())
          .filter((k) => k.startsWith("centralita-"))
          .map((k) => caches.delete(k)),
      );
  }
}
