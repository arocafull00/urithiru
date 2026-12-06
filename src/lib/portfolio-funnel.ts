import { z } from "zod";
import type { Period } from "./types";

export const funnelSites = ["all", "business", "portfolio"] as const;
export type FunnelSite = (typeof funnelSites)[number];

const hosts: Record<FunnelSite, string> = {
  all: "properties.$host IN ('adrianrocafulldev.es', 'portfolio.adrianrocafulldev.es')",
  business: "properties.$host = 'adrianrocafulldev.es'",
  portfolio: "properties.$host = 'portfolio.adrianrocafulldev.es'",
};
const contact = "('cta_contact_click', 'contact_submit', 'booking_click', 'email_click', 'phone_click', 'whatsapp_click')";
const people = (condition: string) => `count(DISTINCT if(${condition}, distinct_id, NULL))`;

export function funnelQueries(period: Period, site: FunnelSite) {
  const where = `timestamp >= now() - INTERVAL ${period * 24} HOUR AND ${hosts[site]}`;
  return {
    totals: `SELECT
      ${people("event = '$pageview'")},
      ${people("event = '$pageview' AND properties.$pathname LIKE '/casos/%'")},
      ${people("event = 'outbound_click'")},
      ${people("event = 'cta_contact_click'")},
      ${people("event = 'contact_form_start'")},
      ${people("event = 'contact_submit'")},
      ${people("event IN ('booking_click', 'email_click', 'phone_click', 'whatsapp_click')")},
      ${people("event = 'tool_request_open'")},
      ${people("event = 'tool_request_form_start'")},
      ${people("event = 'tool_request_submit'")}
    FROM events WHERE ${where}`,
    cases: `SELECT extract(properties.$pathname, '^/casos/([^/]+)') AS slug,
      ${people("event = '$pageview'")} AS visitors,
      ${people("event = 'outbound_click'")} AS outbound,
      ${people(`event IN ${contact}`)} AS contacts
    FROM events WHERE ${where} AND properties.$pathname LIKE '/casos/%'
    GROUP BY slug HAVING slug != '' ORDER BY visitors DESC, slug LIMIT 20`,
    destinations: `SELECT toString(properties.host) AS host, count(DISTINCT distinct_id) AS visitors, count() AS clicks
    FROM events WHERE event = 'outbound_click' AND ${where}
    GROUP BY host ORDER BY visitors DESC, host LIMIT 10`,
    sources: `SELECT source, count() AS visitors, countIf(contacted = 1) AS contacts FROM (
      SELECT distinct_id,
        argMin(coalesce(nullIf(toString(properties.$referring_domain), ''), '$direct'), timestamp) AS source,
        max(event IN ${contact}) AS contacted
      FROM events WHERE ${where} GROUP BY distinct_id
    ) GROUP BY source ORDER BY visitors DESC, source LIMIT 8`,
  };
}

const count = z.number().int().nonnegative();
const row = <T extends z.ZodRawShape>(shape: T) => z.array(z.object(shape));
export const portfolioFunnelSchema = z.object({
  steps: z.object({
    visitors: count, cases: count, outbound: count, cta: count, formStart: count, submit: count, direct: count,
  }),
  tools: z.object({ open: count, formStart: count, submit: count }),
  cases: row({ slug: z.string(), visitors: count, outbound: count, contacts: count }),
  destinations: row({ host: z.string(), visitors: count, clicks: count }),
  sources: row({ source: z.string(), visitors: count, contacts: count }),
});
export type PortfolioFunnelReport = z.infer<typeof portfolioFunnelSchema>;

type Rows = unknown[][];
const numbers = (keys: string[], values: unknown[]) => Object.fromEntries(keys.map((key, index) => [key, Number(values[index])]));
export function toFunnelReport(raw: { totals: Rows; cases: Rows; destinations: Rows; sources: Rows }): PortfolioFunnelReport {
  const [visitors, cases, outbound, cta, formStart, submit, direct, toolOpen, toolStart, toolSubmit] = (raw.totals[0] ?? []).map(Number);
  return portfolioFunnelSchema.parse({
    steps: { visitors, cases, outbound, cta, formStart, submit, direct },
    tools: { open: toolOpen, formStart: toolStart, submit: toolSubmit },
    cases: raw.cases.map(([slug, ...counts]) => ({ slug, ...numbers(["visitors", "outbound", "contacts"], counts) })),
    destinations: raw.destinations.map(([host, ...counts]) => ({ host: host || "Desconocido", ...numbers(["visitors", "clicks"], counts) })),
    sources: raw.sources.map(([source, ...counts]) => ({ source: source === "$direct" ? "Directo" : source, ...numbers(["visitors", "contacts"], counts) })),
  });
}
