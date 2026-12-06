"use client";

import { useCachedSWR } from "@/hooks/use-cached-swr";
import { formatNumber } from "@/lib/format";
import type { Period, Project } from "@/lib/types";
import { funnelSites, type FunnelSite, type PortfolioFunnelReport } from "@/lib/portfolio-funnel";
import { Methodology, Notice, ShareBar } from "./notice";
import { SegmentedControl } from "./segmented-control";
import { Skeleton } from "./ui/skeleton";

export const PORTFOLIO_SITES = [["all", "Todas"], ["business", "Servicios"], ["portfolio", "Porfolio profesional"], ["products", "Productos"]] as const;
export type PortfolioSite = (typeof PORTFOLIO_SITES)[number][0];
const share = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

function Table({ caption, headings, rows, empty }: { caption: string; headings: string[]; rows: (string | number)[][]; empty: string }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-1">{caption}</h3>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table>
            <caption className="sr-only">{caption}</caption>
            <thead><tr>
              {headings.map((heading, index) => <th key={heading} scope="col" className={index ? "text-right" : ""}>{heading}</th>)}
            </tr></thead>
            <tbody>{rows.map(([label, ...values]) => <tr key={label}>
              <td className="max-w-56 break-all">{label}</td>
              {values.map((value, index) => <td key={index} className="text-right">{typeof value === "number" ? formatNumber(value) : value}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      ) : <p className="py-4 text-muted-foreground">{empty}</p>}
    </section>
  );
}

export default function PortfolioFunnel({ project, team, period, userId, site, onSiteChange }: {
  project: Project; team: string; period: Period; userId: string; site: PortfolioSite; onSiteChange: (site: PortfolioSite) => void;
}) {
  const scope: FunnelSite = funnelSites.includes(site as FunnelSite) ? (site as FunnelSite) : "all";
  const { data, error } = useCachedSWR<PortfolioFunnelReport>(
    `/api/portfolio-funnel?${new URLSearchParams({ team, project: project.id, period: String(period), site: scope })}`,
    userId,
  );
  const steps = data ? [
    ["Visitantes", data.steps.visitors],
    ["Ven algún caso", data.steps.cases],
    ["Pulsan «Hablemos»", data.steps.cta],
    ["Empiezan el formulario", data.steps.formStart],
    ["Envían el formulario", data.steps.submit],
  ] as const : [];
  return (
    <div>
      <SegmentedControl label="Web del embudo" value={scope} options={PORTFOLIO_SITES.filter(([id]) => id !== "products")} onChange={onSiteChange} />
      {error && <Notice error className="mt-4">{error.message}{data ? " Se conserva la última lectura." : ""}</Notice>}
      {!data && !error && <Skeleton className="mt-6 h-64 w-full" />}
      {data && (!data.steps.visitors ? (
        <p className="py-10 text-muted-foreground">Sin visitas registradas en este periodo y web.</p>
      ) : <>
        <ol className="m-0 mt-6 list-none space-y-4 p-0">
          {steps.map(([label, value]) => (
            <li key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[13rem_minmax(0,1fr)_8rem]">
              <span>{label}</span>
              <div className="order-last col-span-2 sm:order-none sm:col-span-1">
                <ShareBar value={value} total={data.steps.visitors} />
              </div>
              <span className="text-right tabular-nums"><strong className="font-semibold">{formatNumber(value)}</strong> <span className="text-muted-foreground">· {share(value, data.steps.visitors)} %</span></span>
            </li>
          ))}
        </ol>
        <dl className="m-0 mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-y py-5 lg:grid-cols-4">
          {([
            ["Contacto directo", data.steps.direct],
            ["Salen a un producto o web", data.steps.outbound],
            ["Abren una herramienta", data.tools.open],
            ["Piden una herramienta", data.tools.submit],
          ] as const).map(([label, value]) => (
            <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="m-0 mt-1 text-xl font-semibold tabular-nums">{formatNumber(value)}</dd></div>
          ))}
        </dl>
        <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-2">
          <Table caption="Casos" headings={["Caso", "Visitantes", "Al producto", "Contactan"]}
            rows={data.cases.map((item) => [item.slug, item.visitors, item.outbound, item.contacts])} empty="Nadie ha abierto un caso en este periodo." />
          <Table caption="Procedencia" headings={["Origen", "Visitantes", "Contactan"]}
            rows={data.sources.map((item) => [item.source, item.visitors, item.contacts])} empty="Sin procedencias registradas." />
          <Table caption="Productos y webs enlazadas" headings={["Destino", "Visitantes", "Clics"]}
            rows={data.destinations.map((item) => [item.host, item.visitors, item.clicks])} empty="Nadie ha salido a un producto o web enlazada en este periodo." />
        </div>
      </>)}
      <Methodology source="PostHog">
        <p>Cada visitante es una clave anónima que cambia cada día: quien vuelve otro día cuenta otra vez. La medición empezó el 6 de diciembre de 2026.</p>
        <p>Contacto directo: Cal.com, correo, teléfono o WhatsApp. Los pasos no exigen orden: alguien puede enviar el formulario sin pulsar «Hablemos».</p>
      </Methodology>
    </div>
  );
}
