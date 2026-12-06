"use client";

import { useState } from "react";
import useSWR from "swr";
import type { Period, Project } from "@/lib/types";
import type { FunnelSite, PortfolioFunnelReport } from "@/lib/portfolio-funnel";
import { useDashboard } from "@/stores/dashboard";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";

const sites: [FunnelSite, string][] = [["all", "Todas"], ["business", "Servicios"], ["portfolio", "Porfolio profesional"]];
const number = (value: number) => value.toLocaleString("es-ES");
const share = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

function Table({ caption, headings, rows, empty }: { caption: string; headings: string[]; rows: (string | number)[][]; empty: string }) {
  return (
    <div className="min-w-0">
      <h3 className="px-4 pt-4 text-sm font-medium">{caption}</h3>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table>
            <caption className="sr-only">{caption}</caption>
            <thead className="text-xs text-muted-foreground"><tr>
              {headings.map((heading, index) => <th key={heading} scope="col" className={index ? "text-right" : ""}>{heading}</th>)}
            </tr></thead>
            <tbody>{rows.map(([label, ...values]) => <tr key={label}>
              <td className="max-w-56 break-all">{label}</td>
              {values.map((value, index) => <td key={index} className="text-right tabular-nums">{typeof value === "number" ? number(value) : value}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      ) : <p className="px-4 py-3 text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}

export default function PortfolioFunnel({ project, team, period, userId }: {
  project: Project; team: string; period: Period; userId: string;
}) {
  const [site, setSite] = useState<FunnelSite>("all");
  const cacheKey = `${userId}:${team}:${project.id}:${period}:${site}`;
  const snapshot = useDashboard((state) => state.funnelSnapshots[cacheKey]);
  const { data, error, isValidating, mutate } = useSWR<PortfolioFunnelReport>([
    `/api/portfolio-funnel?${new URLSearchParams({ team, project: project.id, period: String(period), site })}`, userId,
  ], {
    fallbackData: snapshot,
    onSuccess: (result) => {
      const state = useDashboard.getState();
      if (JSON.stringify(state.funnelSnapshots[cacheKey]) === JSON.stringify(result)) return;
      state.patch({ funnelSnapshots: Object.fromEntries([
        ...Object.entries(state.funnelSnapshots).filter(([key]) => key !== cacheKey).slice(-11), [cacheKey, result],
      ]) });
    },
  });
  const steps = data ? [
    ["Visitantes", data.steps.visitors],
    ["Ven algún caso", data.steps.cases],
    ["Pulsan «Hablemos»", data.steps.cta],
    ["Empiezan el formulario", data.steps.formStart],
    ["Envían el formulario", data.steps.submit],
  ] as const : [];
  return (
    <section className="panel min-w-0" aria-labelledby="portfolio-funnel-title">
      <div className="panel-heading flex-wrap gap-3">
        <div className="min-w-0">
          <h2 id="portfolio-funnel-title">Embudo de contacto</h2>
          <p className="text-xs text-muted-foreground">PostHog · últimas {period === 1 ? "24 horas" : `${period} jornadas`}</p>
        </div>
        <Button variant="outline" size="sm" disabled={isValidating} onClick={() => void mutate()}>{isValidating ? "Actualizando…" : "Actualizar"}</Button>
      </div>
      <div className="flex flex-wrap gap-2 border-b p-4" role="group" aria-label="Web del embudo">
        {sites.map(([id, label]) => <Button key={id} variant={site === id ? "secondary" : "ghost"} size="sm" aria-pressed={site === id} onClick={() => setSite(id)}>{label}</Button>)}
      </div>
      {error && <p role="alert" className="px-4 py-3 text-sm text-destructive">{error.message}{data ? " Se conserva la última lectura." : ""}</p>}
      {!data && !error && <Skeleton className="m-4 h-64" />}
      {data && (!data.steps.visitors ? (
        <p className="p-6 text-sm text-muted-foreground">Todavía no hay visitas registradas en PostHog en este periodo y web. La medición empezó el 6 de diciembre de 2026.</p>
      ) : <>
        <ol className="space-y-3 p-4">
          {steps.map(([label, value]) => (
            <li key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 sm:grid-cols-[12rem_minmax(0,1fr)_7rem]">
              <span className="text-sm">{label}</span>
              <div className="order-last col-span-2 h-2 rounded-full bg-muted sm:order-none sm:col-span-1" aria-hidden="true">
                <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(share(value, data.steps.visitors), value ? 1 : 0)}%` }} />
              </div>
              <span className="text-right text-sm tabular-nums"><strong className="font-semibold">{number(value)}</strong> <span className="text-muted-foreground">· {share(value, data.steps.visitors)} %</span></span>
            </li>
          ))}
        </ol>
        <dl className="grid grid-cols-2 gap-4 border-t p-4 sm:grid-cols-4">
          {[
            ["Contacto directo", data.steps.direct],
            ["Salen a un producto o web", data.steps.outbound],
            ["Abren una herramienta", data.tools.open],
            ["Piden una herramienta", data.tools.submit],
          ].map(([label, value]) => (
            <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{number(Number(value))}</dd></div>
          ))}
        </dl>
        <div className="grid border-t lg:grid-cols-2 lg:divide-x">
          <Table caption="Casos" headings={["Caso", "Visitantes", "Al producto", "Contactan"]}
            rows={data.cases.map((item) => [item.slug, item.visitors, item.outbound, item.contacts])} empty="Nadie ha abierto un caso en este periodo." />
          <Table caption="Procedencia" headings={["Origen", "Visitantes", "Contactan"]}
            rows={data.sources.map((item) => [item.source, item.visitors, item.contacts])} empty="Sin procedencias registradas." />
        </div>
        <div className="border-t pb-2">
          <Table caption="Productos y webs enlazadas" headings={["Destino", "Visitantes", "Clics"]}
            rows={data.destinations.map((item) => [item.host, item.visitors, item.clicks])} empty="Nadie ha salido a un producto o web enlazada en este periodo." />
        </div>
        <p className="border-t px-4 py-3 text-xs text-muted-foreground">Cada visitante es una clave anónima que cambia cada día: quien vuelve otro día cuenta otra vez. Contacto directo: Cal.com, correo, teléfono o WhatsApp. Los pasos no exigen orden: alguien puede enviar el formulario sin pulsar «Hablemos».</p>
      </>)}
    </section>
  );
}
