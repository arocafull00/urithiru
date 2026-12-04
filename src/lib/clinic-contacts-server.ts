import "server-only";
import { dateRange, metrics } from "./analytics";
import type { ClinicContacts } from "./clinic-contacts";
import { vercelFetch } from "./vercel";
import type { Period } from "./types";

export async function getClinicContacts(projectId: string, teamId: string, period: Period): Promise<ClinicContacts> {
  const range = dateRange(period);
  const query = async (by: string) => {
    const response = await vercelFetch("/v1/query/web-analytics/visits/aggregate", {
      projectId,
      teamId,
      ...range,
      by,
      filter: "environment eq 'production' and startswith(requestPath, '/clic/')",
      limit: "100",
    });
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error("Vercel ha devuelto un desglose de contactos no válido.");
    return data as Record<string, unknown>[];
  };
  const [paths, totals] = await Promise.all([query("requestPath"), query("environment")]);
  const total = metrics(totals[0] ?? { pageviews: 0, visitors: 0 });
  return {
    clicks: total.pageviews,
    people: total.visitors,
    rows: paths
      .map((row) => ({ id: String(row.requestPath).replace(/^\/clic\//, ""), ...metrics(row) }))
      .sort((a, b) => b.pageviews - a.pageviews),
  };
}
