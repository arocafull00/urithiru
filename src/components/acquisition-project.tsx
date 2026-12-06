"use client";

import { useCachedSWR } from "@/hooks/use-cached-swr";
import { ACQUISITION_CHANNELS, diariamenteSurface } from "@/lib/acquisition";
import type { Acquisition, Period, Project } from "@/lib/types";
import { AcquisitionRow } from "./acquisition-row";
import { Methodology, Notice } from "./notice";
import { SignupSummaryTable } from "./signup-summary";
import { Skeleton } from "./ui/skeleton";

export function AcquisitionProject({ project, team, period, userId }: {
  project: Project;
  team: string;
  period: Period;
  userId: string;
}) {
  const { data, error } = useCachedSWR<Acquisition>(
    `/api/acquisition?team=${encodeURIComponent(team)}&project=${encodeURIComponent(project.id)}&period=${period}`,
    userId,
  );
  const app = diariamenteSurface(project) === "app";
  const measured = data?.rows.some((row) => row.pageviews > 0);
  return (
    <div className="space-y-10">
      <section aria-labelledby="acquisition-title">
        <h3 id="acquisition-title" className="mb-1">Visitantes por canal</h3>
        {error && <Notice error>{error.message}{data ? " Se conserva la última lectura." : ""}</Notice>}
        {!data && !error && <Skeleton className="h-48 w-full" />}
        {data && !measured && <p className="py-6 text-muted-foreground">Sin visitas medidas por canal en este periodo.</p>}
        {data && measured && (
          <table>
            <thead>
              <tr>
                <th scope="col">Origen</th>
                <th scope="col" className="text-right">Web</th>
                {app && <th scope="col" className="text-right">Android · Google Play</th>}
              </tr>
            </thead>
            <tbody>
              {ACQUISITION_CHANNELS.map((channel) => <AcquisitionRow key={channel.id} channel={channel.id} label={channel.label} rows={data.rows} android={app} />)}
            </tbody>
          </table>
        )}
      </section>
      {app && (
        <section aria-labelledby="signups-title">
          <h3 id="signups-title" className="mb-1">Altas de cuentas por origen</h3>
          <SignupSummaryTable projectId={project.id} team={team} period={period} userId={userId} />
        </section>
      )}
      <Methodology source="Vercel Web Analytics">
        <p>Visitantes estimados por Vercel y páginas vistas, no cuentas registradas. El canal se conserva durante la visita (30 minutos de inactividad). No sumes visitantes entre canales, plataformas o sitios: pueden repetirse.</p>
        <p>Android identifica la app de Google Play; un navegador en Android cuenta como web. La landing solo mide web.</p>
        <p>El origen se detecta por utm_source o la web de procedencia. Si una red oculta ambos, o el origen se pierde al instalar desde Play Store, figura como sin origen.</p>
      </Methodology>
    </div>
  );
}
