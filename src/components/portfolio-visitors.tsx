"use client";

import { useState } from "react";
import { useCachedSWR } from "@/hooks/use-cached-swr";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { Period, Project } from "@/lib/types";
import type { PortfolioVisitorsReport } from "@/lib/portfolio-visitors";
import { Methodology, Notice } from "./notice";
import { PORTFOLIO_SITES, type PortfolioSite } from "./portfolio-funnel";
import { SegmentedControl } from "./segmented-control";
import { TablePagination } from "./table-pagination";
import { Skeleton } from "./ui/skeleton";

const PAGE_SIZE = 6;

export default function PortfolioVisitors({ project, team, period, userId, site, onSiteChange }: {
  project: Project; team: string; period: Period; userId: string; site: PortfolioSite; onSiteChange: (site: PortfolioSite) => void;
}) {
  const [pagination, setPagination] = useState({ key: "", page: 0 });
  const filterKey = `${team}:${project.id}:${period}:${site}`;
  const page = pagination.key === filterKey ? pagination.page : 0;
  const { data, error, isValidating } = useCachedSWR<PortfolioVisitorsReport>(
    `/api/portfolio-visitors?${new URLSearchParams({ team, project: project.id, period: String(period), site, page: String(page) })}`,
    userId,
    {
      onSuccess: (result) => {
        if (page > 0 && !result.visitors.length) setPagination({ key: filterKey, page: Math.max(0, Math.ceil(result.totals.visitors / PAGE_SIZE) - 1) });
      },
    },
  );
  return (
    <div>
      <SegmentedControl label="Web consultada" value={site} options={PORTFOLIO_SITES} onChange={onSiteChange} />
      {error && <Notice error className="mt-4">{error.message}{data ? " Se conserva la última lectura." : ""}</Notice>}
      {!data && !error && <Skeleton className="mt-6 h-64 w-full" />}
      {data && <>
        <dl className="m-0 mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-y py-5 lg:grid-cols-4">
          {([["Navegadores únicos", data.totals.visitors], ["Nuevos", data.totals.new], ["Recurrentes", data.totals.returning], ["Páginas vistas", data.totals.pageviews]] as const).map(([label, value]) => (
            <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="m-0 mt-1 text-[28px] leading-9 font-semibold tracking-tight tabular-nums">{formatNumber(value)}</dd></div>
          ))}
        </dl>
        {!data.totals.visitors ? <p className="py-10 text-muted-foreground">Sin visitas con consentimiento en este periodo y web.</p> : <>
          <section className="mt-8">
            <h3 className="mb-1">Dispositivos</h3>
            <table>
              <thead><tr><th scope="col">Tipo</th><th scope="col" className="text-right">Navegadores</th><th scope="col" className="text-right">Páginas vistas</th></tr></thead>
              <tbody>{data.devices.map((device) => <tr key={device.label}><td>{device.label}</td><td className="text-right font-medium">{formatNumber(device.visitors)}</td><td className="text-right">{formatNumber(device.pageviews)}</td></tr>)}</tbody>
            </table>
          </section>
          <section className="mt-8">
            <h3 className="mb-1">Visitas</h3>
            <div className="overflow-x-auto">
              <table className="min-w-[720px]">
                <caption className="sr-only">Visitantes anónimos, dispositivo y actividad del periodo</caption>
                <thead><tr>
                  <th scope="col">Visitante</th>
                  <th scope="col">Dispositivo</th>
                  <th scope="col">Primera visita</th>
                  <th scope="col">Última visita</th>
                  <th scope="col" className="text-right">Vistas</th>
                  <th scope="col">Procedencia y última página</th>
                </tr></thead>
                <tbody>{data.visitors.map((visitor) => <tr key={visitor.id} className="align-top">
                  <td className="font-mono text-xs whitespace-nowrap">{visitor.id.slice(0, 10).toUpperCase()}</td>
                  <td className="whitespace-nowrap">{visitor.device}<span className="block text-xs text-muted-foreground">{visitor.browser} · {visitor.os}</span></td>
                  <td className="text-xs whitespace-nowrap">{formatDateTime(visitor.firstSeen)}</td>
                  <td className="text-xs whitespace-nowrap">{formatDateTime(visitor.lastSeen)}</td>
                  <td className="text-right">{formatNumber(visitor.pageviews)}</td>
                  <td className="max-w-64 text-xs break-all">{visitor.referrer}<span className="block text-muted-foreground">{visitor.path}</span></td>
                </tr>)}</tbody>
              </table>
            </div>
            <TablePagination label="visitantes del porfolio" page={page} total={data.totals.visitors} pageSize={PAGE_SIZE} disabled={isValidating} onPageChange={(next) => setPagination({ key: filterKey, page: next })} />
          </section>
        </>}
      </>}
      <Methodology source="medición propia con consentimiento">
        <p>Solo incluye visitantes que aceptan la medición. Un navegador cuenta una vez en el periodo, aunque vuelva varios días. Otro navegador, incógnito o borrar cookies puede contar de nuevo.</p>
        <p>Nuevo: primera visita registrada en el periodo. Recurrente: ya había visitado alguna de estas webs antes del periodo. El tipo de dispositivo se estima con el navegador; un visitante puede aparecer en más de una categoría.</p>
        {data?.measuredSince && <p>Primer dato conservado: {formatDateTime(data.measuredSince)}. Las visitas anteriores siguen en Vercel Analytics.</p>}
      </Methodology>
    </div>
  );
}
