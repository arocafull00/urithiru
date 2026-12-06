"use client";

import { useCachedSWR } from "@/hooks/use-cached-swr";
import { CONTACT_CHANNELS, contactButton, type ClinicContacts as Report } from "@/lib/clinic-contacts";
import type { Period, Project } from "@/lib/types";
import { BreakdownList } from "./breakdown-list";
import { Notice } from "./notice";
import { Stat, StatRow } from "./stat";

export default function ClinicContacts({ project, team, period, userId }: {
  project: Project;
  team: string;
  period: Period;
  userId: string;
}) {
  const { data, error } = useCachedSWR<Report>(
    `/api/clinic-contacts?team=${encodeURIComponent(team)}&project=${encodeURIComponent(project.id)}&period=${period}`,
    userId,
  );
  const visitors = project.analytics?.visitors ?? 0;
  const row = (label: string, pageviews: number) => ({ label, pageviews, visitors: 0 });
  const channels = Object.entries(CONTACT_CHANNELS).map(([id, label]) => row(
    label,
    (data?.rows ?? []).filter((item) => contactButton(item.id).channel === id).reduce((n, item) => n + item.pageviews, 0),
  ));
  const buttons = (data?.rows ?? []).map((item) => {
    const button = contactButton(item.id);
    return row(button.channel ? `${button.place} · ${CONTACT_CHANNELS[button.channel]}` : button.place, item.pageviews);
  });
  return (
    <div>
      {error && <Notice error>{error.message}{data ? " Se conserva la última lectura." : ""}</Notice>}
      <StatRow label="Contactos desde la web" className="border-t-0 pt-0 lg:grid-cols-3">
        <Stat label="Clics en botones de contacto" loading={!data && !error} value={data?.clicks} />
        <Stat label="Personas" loading={!data && !error} value={data?.people} />
        <Stat label="De los visitantes" loading={!data && !error} value={data && visitors ? `${(Math.round((data.people / visitors) * 1000) / 10).toLocaleString("es-ES")} %` : null} />
      </StatRow>
      {data && (data.clicks ? (
        <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-2">
          <BreakdownList title="Por canal" unit="Clics" rows={channels} />
          <BreakdownList title="Por botón" unit="Clics" rows={buttons} />
        </div>
      ) : <p className="py-10 text-muted-foreground">Nadie ha pulsado un botón de contacto en este periodo.</p>)}
    </div>
  );
}
