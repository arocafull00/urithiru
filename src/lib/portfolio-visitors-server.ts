import "server-only";
import { HttpError } from "./http";
import { portfolioVisitorsSchema, type VisitorSite } from "./portfolio-visitors";
import type { Period } from "./types";

export async function getPortfolioVisitors(period: Period, site: VisitorSite, page: number) {
  const secret = process.env.PORTFOLIO_VISITORS_SECRET;
  if (!secret) throw new HttpError(503, "Falta conectar la medición del porfolio en el servidor.");
  const url = new URL("/api/visitor-report", process.env.PORTFOLIO_API_URL || "https://adrianrocafulldev.es");
  url.search = new URLSearchParams({ period: String(period), site, page: String(page) }).toString();
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${secret}` }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new HttpError(502, "No se pudo consultar la medición del porfolio. Revisa la conexión entre ambos proyectos.");
  return portfolioVisitorsSchema.parse(await response.json());
}
