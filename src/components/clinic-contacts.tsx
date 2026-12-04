"use client";

import useSWR from "swr";
import { CONTACT_CHANNELS, contactButton, type ClinicContacts as Report } from "@/lib/clinic-contacts";
import type { Period, Project } from "@/lib/types";
import { useDashboard } from "@/stores/dashboard";
import { Skeleton } from "./ui/skeleton";

const number = (value: number) => value.toLocaleString("es-ES");

export default function ClinicContacts({ project, team, period, userId }: {
  project: Project;
  team: string;
  period: Period;
  userId: string;
}) {
  const cacheKey = `${userId}:${team}:${project.id}:${period}`;
  const snapshot = useDashboard((state) => state.contactSnapshots[cacheKey]);
  const { data, error } = useSWR<Report>([
    `/api/clinic-contacts?team=${encodeURIComponent(team)}&project=${encodeURIComponent(project.id)}&period=${period}`,
    userId,
  ], {
    fallbackData: snapshot,
    onSuccess: (result) => {
      const state = useDashboard.getState();
      if (JSON.stringify(state.contactSnapshots[cacheKey]) === JSON.stringify(result)) return;
      state.patch({ contactSnapshots: Object.fromEntries([
        ...Object.entries(state.contactSnapshots).filter(([key]) => key !== cacheKey).slice(-19),
        [cacheKey, result],
      ]) });
    },
  });
  const visitors = project.analytics?.visitors ?? 0;
  const channels = Object.entries(CONTACT_CHANNELS).map(([id, label]) => ({
    label,
    pageviews: (data?.rows ?? []).filter((row) => contactButton(row.id).channel === id).reduce((n, row) => n + row.pageviews, 0),
  }));
  return (
    <section className="panel min-w-0" aria-labelledby="clinic-contacts-title">
      <div className="panel-heading">
        <h2 id="clinic-contacts-title">Contactos desde la web</h2>
      </div>
      {error && <p role="alert" className="px-4 py-3 text-sm text-destructive">{error.message}{data ? " Se conserva la última lectura." : ""}</p>}
      {!data && !error && <Skeleton className="m-4 h-40" />}
      {data && <>
        <dl className="grid grid-cols-3 gap-4 px-[22px] py-4">
          <div><dt className="text-xs text-muted-foreground">Clics</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{number(data.clicks)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Personas</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{number(data.people)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">De los visitantes</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{visitors ? `${Math.round((data.people / visitors) * 1000) / 10} %` : "—"}</dd></div>
        </dl>
        {data.clicks ? (
          <div className="grid border-t md:grid-cols-2">
            <div className="breakdown-rows pt-2">
              {channels.map((channel) => <div key={channel.label}><span>{channel.label}</span><strong>{number(channel.pageviews)}</strong></div>)}
            </div>
            <div className="breakdown-rows pt-2 md:border-l">
              {data.rows.map((row) => {
                const button = contactButton(row.id);
                return <div key={row.id}><span>{button.place}{button.channel && <span className="text-muted-foreground"> · {CONTACT_CHANNELS[button.channel]}</span>}</span><strong>{number(row.pageviews)}</strong></div>;
              })}
            </div>
          </div>
        ) : <p className="border-t px-[22px] py-6 text-sm text-muted-foreground">Nadie ha pulsado un botón de contacto en este periodo.</p>}
      </>}
    </section>
  );
}
