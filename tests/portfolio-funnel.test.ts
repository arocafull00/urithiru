import test from "node:test";
import assert from "node:assert/strict";
import { funnelQueries, portfolioFunnelSchema, toFunnelReport } from "../src/lib/portfolio-funnel";

test("funnel queries are bounded by period and production hosts", () => {
  const all = funnelQueries(7, "all");
  assert.match(all.totals, /INTERVAL 168 HOUR/);
  assert.match(all.totals, /'adrianrocafulldev\.es', 'portfolio\.adrianrocafulldev\.es'/);
  assert.match(funnelQueries(1, "portfolio").cases, /INTERVAL 24 HOUR AND properties\.\$host = 'portfolio\.adrianrocafulldev\.es'/);
  assert.match(funnelQueries(30, "business").sources, /properties\.\$host = 'adrianrocafulldev\.es'/);
});

test("maps PostHog rows into a validated report", () => {
  const report = toFunnelReport({
    totals: [[10, 4, 2, 3, 2, 1, 1, 2, 1, 1]],
    cases: [["rocafull-instalaciones", 4, 2, 1]],
    destinations: [["", 1, 3], ["gas-app-five.vercel.app", "2", "2"]],
    sources: [["$direct", 6, 1], ["www.google.com", 4, 0]],
  });
  assert.deepEqual(report.steps, { visitors: 10, cases: 4, outbound: 2, cta: 3, formStart: 2, submit: 1, direct: 1 });
  assert.deepEqual(report.tools, { open: 2, formStart: 1, submit: 1 });
  assert.equal(report.destinations[0].host, "Desconocido");
  assert.equal(report.destinations[1].visitors, 2);
  assert.equal(report.sources[0].source, "Directo");
  assert.throws(() => toFunnelReport({ totals: [], cases: [], destinations: [], sources: [] }));
  assert.equal(portfolioFunnelSchema.safeParse({ ...report, steps: { ...report.steps, submit: -1 } }).success, false);
});
