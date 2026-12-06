"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import useSWR from "swr";
import { useCachedSWR } from "@/hooks/use-cached-swr";
import { useDashboardData, useSession } from "@/hooks/use-dashboard-data";
import { lastPeriod } from "@/lib/format";
import { projectStatus, type Tone } from "@/lib/project-status";
import { logsUrl, usageUrl } from "@/lib/routes";
import { mergeSeries, totals } from "@/lib/traffic";
import type { Dashboard, LogResult, Period } from "@/lib/types";
import type { UsageResult } from "@/lib/usage-limits";
import { Notice } from "./notice";
import { PageHeader, PeriodSwitch, RefreshButton } from "./page-header";
import { ProjectsTable } from "./projects-table";
import { Stat, StatRow } from "./stat";
import { Status } from "./status";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";

const TrafficChart = dynamic(() => import("./traffic-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full" />,
});
const TOP = 8;

type Item = {
  key: string;
  tone: Tone;
  title: string;
  detail: string;
  href: string;
  hint?: string;
};

export function ConnectionEmpty() {
  return (
    <div className="empty-state">
      <h2>Conecta Vercel para empezar</h2>
      <p>
        Urithiru reúne el tráfico, los despliegues y los logs de tus proyectos
        de Vercel.
      </p>
      <Button asChild>
        <Link href="/settings">Configurar Vercel</Link>
      </Button>
    </div>
  );
}

export function Overview() {
  const dashboard = useDashboardData();
  const { data, error, session } = dashboard;
  return (
    <>
      <PageHeader title="Resumen">
        {session.vercel && (
          <>
            <PeriodSwitch />
            <RefreshButton updatedAt={data?.fetchedAt} />
          </>
        )}
      </PageHeader>
      {!session.vercel ? (
        <ConnectionEmpty />
      ) : (
        <>
          {error && (
            <Notice error>
              {error.message}.{" "}
              {data
                ? "Se conserva la última lectura."
                : "No se han podido cargar los proyectos."}
            </Notice>
          )}
          {data ? (
            <Content data={data} team={dashboard.team} period={dashboard.period} />
          ) : (
            !error && (
              <div className="space-y-8">
                <Skeleton className="h-6 w-72" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-72 w-full" />
              </div>
            )
          )}
        </>
      )}
    </>
  );
}

function Content({
  data,
  team,
  period,
}: {
  data: Dashboard;
  team: string;
  period: Period;
}) {
  const session = useSession();
  const logs = useSWR<LogResult>([
    logsUrl(team, period, "", true),
    session.userId,
  ]);
  const usage = useCachedSWR<UsageResult>(usageUrl(team), session.userId, {
    refreshInterval: 600000,
  });
  const traffic = totals(data.projects);
  const active = data.projects.filter((p) => (p.analytics?.pageviews ?? 0) > 0);
  const names = new Map(data.projects.map((p) => [p.id, p.name]));

  const items: Item[] = [];
  const statuses = new Map<string, Item[]>();
  for (const p of data.projects) {
    const status = projectStatus(p);
    if (status && status.tone !== "muted")
      statuses.set(status.label, [
        ...(statuses.get(status.label) ?? []),
        {
          key: `status:${p.id}`,
          tone: status.tone,
          title: p.name,
          detail: status.label,
          hint: status.detail,
          href: `/projects/${p.id}`,
        },
      ]);
  }
  for (const [label, group] of statuses)
    if (group.length > 2)
      items.push({
        ...group[0],
        key: `status:${label}`,
        title: `${group.length} proyectos`,
        href: "/projects",
      });
    else items.push(...group);
  const byProject = new Map<string, number>();
  for (const log of logs.data?.logs ?? [])
    byProject.set(log.projectId, (byProject.get(log.projectId) ?? 0) + 1);
  for (const [id, count] of [...byProject].sort((a, b) => b[1] - a[1]))
    items.push({
      key: `errors:${id}`,
      tone: "danger",
      title: names.get(id) ?? id,
      detail: `${count.toLocaleString("es-ES")} ${count === 1 ? "error" : "errores"}`,
      href: `/logs?project=${encodeURIComponent(id)}`,
    });
  if (logs.error)
    items.push({
      key: "logs",
      tone: "warn",
      title: "Logs",
      detail: "No se han podido consultar",
      hint: logs.error.message,
      href: "/logs",
    });
  if (logs.data?.issues.length)
    items.push({
      key: "issues",
      tone: "warn",
      title: "Logs",
      detail: `${logs.data.issues.length} ${logs.data.issues.length === 1 ? "aviso" : "avisos"} de lectura parcial`,
      href: "/logs",
    });
  for (const provider of usage.data?.providers ?? [])
    for (const meter of provider.meters) {
      const percent = meter.limit ? (meter.used / meter.limit) * 100 : 0;
      if (percent >= 70)
        items.push({
          key: `usage:${provider.name}:${meter.id}`,
          tone: percent >= 90 ? "danger" : "warn",
          title: provider.name,
          detail: `${meter.label} al ${Math.round(percent)} % del límite`,
          href: "/settings#usage",
        });
    }
  const errors = logs.data?.logs.length;

  return (
    <>
      <section aria-labelledby="attention-title">
        <h2 id="attention-title" className={items.length ? "" : "sr-only"}>
          Requiere atención
        </h2>
        {items.length ? (
          <ul className="mt-2 divide-y border-y">
            {items.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  title={item.hint}
                  className="group flex flex-wrap items-center gap-x-3 gap-y-0.5 py-3 hover:bg-muted sm:px-2"
                >
                  <span className="font-medium">{item.title}</span>
                  <Status tone={item.tone} className="text-sm font-normal">
                    {item.detail}
                  </Status>
                  <span className="ml-auto text-sm font-medium text-link group-hover:underline">
                    Ver
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : logs.isLoading ? (
          <Skeleton className="h-5 w-72" />
        ) : (
          <p className="text-muted-foreground">
            Sin incidencias detectadas en {lastPeriod(period)}.
            {logs.data?.mode !== "history" &&
              " La lectura en vivo solo cubre los despliegues actuales."}
          </p>
        )}
      </section>

      <StatRow label="Cifras del periodo" className="mt-8">
        <Stat
          label="Visitantes"
          hint="Suma de cada proyecto: una misma persona puede contar en varios sitios."
          value={traffic.measured ? traffic.current.visitors : null}
          previous={traffic.previous?.visitors}
          basis={traffic.comparable.visitors}
        />
        <Stat
          label="Páginas vistas"
          value={traffic.measured ? traffic.current.pageviews : null}
          previous={traffic.previous?.pageviews}
          basis={traffic.comparable.pageviews}
        />
        <Stat
          label="Proyectos con tráfico"
          value={String(active.length)}
          detail={`de ${data.projects.length}`}
        />
        <Stat
          label="Errores"
          loading={logs.isLoading}
          value={
            errors === undefined
              ? null
              : `${errors.toLocaleString("es-ES")}${logs.data?.truncated ? "+" : ""}`
          }
        />
      </StatRow>

      <section className="mt-8" aria-labelledby="traffic-title">
        <h2 id="traffic-title" className="mb-3">
          Tráfico
        </h2>
        <TrafficChart data={mergeSeries(data.projects)} hourly={period === 1} />
      </section>

      <section className="mt-10" aria-labelledby="projects-title">
        <div className="mb-1 flex items-baseline justify-between gap-4">
          <h2 id="projects-title">Proyectos</h2>
          {data.projects.length > TOP && (
            <Link href="/projects" className="link text-sm">
              Ver los {data.projects.length} proyectos
            </Link>
          )}
        </div>
        {data.projects.length ? (
          <ProjectsTable
            projects={data.projects}
            teamSlug={data.teamSlug}
            limit={TOP}
          />
        ) : (
          <p className="small-empty">Este equipo todavía no tiene proyectos.</p>
        )}
      </section>
    </>
  );
}
