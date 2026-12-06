import "server-only";
import { HttpError } from "./http";
import { funnelQueries, toFunnelReport, type FunnelSite } from "./portfolio-funnel";
import type { Period } from "./types";

async function hogql(sql: string, key: string) {
  const host = process.env.PORTFOLIO_POSTHOG_HOST || "https://eu.posthog.com";
  const project = process.env.PORTFOLIO_POSTHOG_PROJECT_ID || "386002";
  const response = await fetch(`${host}/api/projects/${project}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query: sql } }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 401 || response.status === 403) throw new HttpError(502, "PostHog ha rechazado la clave. Revisa PORTFOLIO_POSTHOG_API_KEY.");
  if (!response.ok) throw new HttpError(502, "No se pudo consultar PostHog. Inténtalo de nuevo.");
  const { results } = await response.json() as { results?: unknown[][] };
  if (!Array.isArray(results)) throw new HttpError(502, "PostHog ha devuelto una respuesta inesperada.");
  return results;
}

export async function getPortfolioFunnel(period: Period, site: FunnelSite) {
  const key = process.env.PORTFOLIO_POSTHOG_API_KEY;
  if (!key) throw new HttpError(503, "Falta conectar PostHog en el servidor.");
  const queries = funnelQueries(period, site);
  const [totals, cases, destinations, sources] = await Promise.all(
    [queries.totals, queries.cases, queries.destinations, queries.sources].map((sql) => hogql(sql, key)),
  );
  return toFunnelReport({ totals, cases, destinations, sources });
}
