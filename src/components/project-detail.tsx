"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useCachedSWR } from "@/hooks/use-cached-swr";
import { useDashboardData } from "@/hooks/use-dashboard-data";
import { diariamenteSurface } from "@/lib/acquisition";
import { isClinicProject } from "@/lib/clinic-contacts";
import { isPortfolioProject } from "@/lib/portfolio-project";
import { projectStatus } from "@/lib/project-status";
import type { Details, Period, Project } from "@/lib/types";
import { BreakdownList } from "./breakdown-list";
import { LogsView } from "./logs";
import { Notice } from "./notice";
import { ConnectionEmpty } from "./overview";
import { PageHeader, PeriodSwitch, RefreshButton } from "./page-header";
import type { PortfolioSite } from "./portfolio-funnel";
import { Stat, StatRow } from "./stat";
import { FavoriteButton, Status } from "./status";
import { Skeleton } from "./ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

const loading = () => <Skeleton className="h-72 w-full" />;
const TrafficChart = dynamic(() => import("./traffic-chart"), {
  ssr: false,
  loading,
});
const AcquisitionProject = dynamic(
  () => import("./acquisition-project").then((m) => m.AcquisitionProject),
  { loading },
);
const PortfolioFunnel = dynamic(() => import("./portfolio-funnel"), { loading });
const PortfolioVisitors = dynamic(() => import("./portfolio-visitors"), {
  loading,
});
const ClinicContacts = dynamic(() => import("./clinic-contacts"), { loading });

const DEVICES: Record<string, string> = {
  desktop: "Escritorio",
  mobile: "Móvil",
  tablet: "Tableta",
};
const regions = new Intl.DisplayNames(["es"], { type: "region" });
function country(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  try {
    return regions.of(code) ?? code;
  } catch {
    return code;
  }
}

export function ProjectDetail({ id }: { id: string }) {
  const { data, error, session, team, period } = useDashboardData();
  const project = data?.projects.find((p) => p.id === id);
  const status = project && projectStatus(project);
  const parent = { href: "/projects", label: "Proyectos" };
  if (!session.vercel)
    return (
      <>
        <PageHeader title="Proyecto" parent={parent} />
        <ConnectionEmpty />
      </>
    );
  if (!project)
    return (
      <>
        <PageHeader title="Proyecto" parent={parent} />
        {error && <Notice error>{error.message}</Notice>}
        {data ? (
          <div className="empty-state">
            <h2>Este proyecto no está en el equipo seleccionado</h2>
            <Link href="/projects" className="link">
              Ver todos los proyectos
            </Link>
          </div>
        ) : (
          !error && <Skeleton className="h-96 w-full" />
        )}
      </>
    );
  return (
    <>
      <PageHeader
        title={project.name}
        parent={parent}
        meta={
          <>
            {project.domain && (
              <a
                href={`https://${project.domain}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-foreground"
              >
                {project.domain}
              </a>
            )}
            {data?.teamSlug && (
              <a
                href={`https://vercel.com/${encodeURIComponent(data.teamSlug)}/${encodeURIComponent(project.name)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-foreground"
              >
                Vercel
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            )}
            {status && (
              <Status tone={status.tone} title={status.detail}>
                {status.label}
              </Status>
            )}
          </>
        }
      >
        <FavoriteButton project={project} className="size-9 border border-input" />
        <PeriodSwitch />
        <RefreshButton updatedAt={data?.fetchedAt} />
      </PageHeader>
      {error && (
        <Notice error>{error.message}. Se conserva la última lectura.</Notice>
      )}
      <Body
        key={project.id}
        project={project}
        team={team}
        period={period}
        userId={session.userId}
      />
    </>
  );
}

function Body({
  project,
  team,
  period,
  userId,
}: {
  project: Project;
  team: string;
  period: Period;
  userId: string;
}) {
  const [tab, setTab] = useState("traffic");
  const [site, setSite] = useState<PortfolioSite>("all");
  const [allLogs, setAllLogs] = useState(false);
  const acquisition = Boolean(diariamenteSurface(project));
  const portfolio = isPortfolioProject(project);
  const clinic = isClinicProject(project) && Boolean(project.analytics);
  const shared = { project, team, period, userId };
  return (
    <>
      {project.analytics && (
        <>
          <StatRow label="Cifras del periodo" className="lg:grid-cols-4">
            <Stat
              label="Visitantes"
              value={project.analytics.visitors}
              previous={project.analytics.previous?.visitors}
            />
            <Stat
              label="Páginas vistas"
              value={project.analytics.pageviews}
              previous={project.analytics.previous?.pageviews}
            />
          </StatRow>
          <div className="mt-8">
            <TrafficChart data={project.analytics.series} hourly={period === 1} />
          </div>
        </>
      )}
      <Tabs value={tab} onValueChange={setTab} className="mt-8 gap-6">
        <div className="overflow-x-auto shadow-[inset_0_-1px_0_var(--border)]">
          <TabsList variant="line" className="gap-5 p-0">
            {[
              ["traffic", "Tráfico"],
              ["errors", "Errores"],
              acquisition && ["acquisition", "Adquisición"],
              portfolio && ["funnel", "Embudo de contacto"],
              portfolio && ["visitors", "Visitantes"],
              clinic && ["contacts", "Contactos"],
            ]
              .filter((item): item is [string, string] => Boolean(item))
              .map(([value, label]) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="h-9 flex-none px-0.5 after:bg-primary data-[state=active]:text-foreground group-data-[orientation=horizontal]/tabs:after:bottom-0"
                >
                  {label}
                </TabsTrigger>
              ))}
          </TabsList>
        </div>
        <TabsContent value="traffic">
          <Traffic {...shared} />
        </TabsContent>
        <TabsContent value="errors">
          <LogsView
            projects={[project]}
            projectId={project.id}
            all={allLogs}
            onAllChange={setAllLogs}
          />
        </TabsContent>
        {acquisition && (
          <TabsContent value="acquisition">
            <AcquisitionProject {...shared} />
          </TabsContent>
        )}
        {portfolio && (
          <>
            <TabsContent value="funnel">
              <PortfolioFunnel {...shared} site={site} onSiteChange={setSite} />
            </TabsContent>
            <TabsContent value="visitors">
              <PortfolioVisitors {...shared} site={site} onSiteChange={setSite} />
            </TabsContent>
          </>
        )}
        {clinic && (
          <TabsContent value="contacts">
            <ClinicContacts {...shared} />
          </TabsContent>
        )}
      </Tabs>
    </>
  );
}

function Traffic({
  project,
  team,
  period,
  userId,
}: {
  project: Project;
  team: string;
  period: Period;
  userId: string;
}) {
  const { data, error } = useCachedSWR<Details>(
    project.analytics
      ? `/api/analytics?team=${encodeURIComponent(team)}&project=${encodeURIComponent(project.id)}&period=${period}`
      : null,
    userId,
  );
  if (!project.analytics)
    return (
      <Notice>
        {project.analyticsError ??
          "Activa Web Analytics en Vercel para consultar las páginas, fuentes y países de este proyecto."}
      </Notice>
    );
  if (error && !data) return <Notice error>{error.message}</Notice>;
  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
      {error && (
        <div className="lg:col-span-2">
          <Notice error>{error.message} Se conserva la última lectura.</Notice>
        </div>
      )}
      <BreakdownList title="Páginas" rows={data?.pages} />
      <BreakdownList
        title="Fuentes"
        rows={data?.referrers}
        name={(label) => label || "Directo"}
      />
      <BreakdownList title="Países" rows={data?.countries} name={country} />
      <BreakdownList
        title="Dispositivos"
        rows={data?.devices}
        name={(label) => DEVICES[label.toLowerCase()] ?? label}
      />
      {data && data.domains.length > 0 && (
        <BreakdownList title="Dominios" rows={data.domains} />
      )}
    </div>
  );
}
