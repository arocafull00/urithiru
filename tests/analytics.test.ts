import test from "node:test";
import assert from "node:assert/strict";
import {
  dateRange,
  previousRange,
  optionalMetrics,
  metrics,
  trafficSeries,
  mapConcurrent,
  domainBreakdown,
  splitHost,
} from "../src/lib/analytics";
test("separa el dominio que Landora antepone a la ruta", () => {
  assert.deepEqual(splitHost("/espinosa-visuals.landora.es/productos"), {
    host: "espinosa-visuals.landora.es",
    path: "/productos",
  });
  assert.deepEqual(splitHost("/landora.es"), { host: "landora.es", path: "/" });
  assert.deepEqual(splitHost("/productos"), { host: null, path: "/productos" });
});
test("agrupa las páginas por dominio y oculta el panel sin dominios", () => {
  const row = (label: string, pageviews: number) => ({
    label,
    pageviews,
    visitors: 1,
  });
  assert.deepEqual(
    domainBreakdown([
      row("/landora.es", 3),
      row("/a.landora.es/x", 5),
      row("/landora.es/editor", 4),
      row("/", 2),
      row("Others", 1),
    ]).map((r) => [r.label, r.pageviews]),
    [
      ["landora.es", 7],
      ["a.landora.es", 5],
      ["Sin dominio", 2],
      ["Otros", 1],
    ],
  );
  assert.deepEqual(domainBreakdown([row("/", 2), row("Others", 1)]), []);
});
test("7 días abarcan siete fechas UTC, incluso junto a cambios de hora", () => {
  const range = dateRange(7, new Date("2026-10-28T18:42:00Z"));
  assert.equal(range.since, "2026-10-22T00:00:00.000Z");
  assert.equal(range.until, "2026-10-28T18:42:00.000Z");
});
test("el periodo anterior dura lo mismo y termina donde empieza el actual", () => {
  const now = new Date("2026-10-28T18:42:00Z");
  for (const period of [1, 7, 30] as const) {
    const current = dateRange(period, now);
    const previous = previousRange(period, now);
    assert.equal(previous.until, current.since);
    assert.equal(
      Date.parse(previous.until) - Date.parse(previous.since),
      Date.parse(current.until) - Date.parse(current.since),
    );
  }
  assert.equal(optionalMetrics(null), null);
  assert.equal(optionalMetrics({ visitors: 1 }), null);
  assert.deepEqual(optionalMetrics({ visitors: 1, pageviews: 2 }), {
    visitors: 1,
    pageviews: 2,
  });
});
test("24 horas agrupan 24 cubos horarios", () => {
  assert.equal(
    dateRange(1, new Date("2026-10-28T18:42:00Z")).since,
    "2026-10-27T19:00:00.000Z",
  );
});
test("los formatos desconocidos no se convierten en falsos ceros", () => {
  for (const input of [
    null,
    {},
    { visitors: 10 },
    { visitors: 10, pageviews: "2" },
    { visitors: NaN, pageviews: 0 },
  ])
    assert.throws(() => metrics(input));
  assert.deepEqual(metrics({ visitors: 0, pageviews: 0 }), {
    visitors: 0,
    pageviews: 0,
  });
  assert.throws(() => trafficSeries({}));
});
test("ordenar la serie no cambia sus métricas", () => {
  assert.deepEqual(
    trafficSeries([
      { timestamp: "2026-10-28T00:00:00Z", pageviews: 8, visitors: 3 },
      { timestamp: "2026-10-27T00:00:00Z", pageviews: 4, visitors: 2 },
    ]).map((p) => p.pageviews),
    [4, 8],
  );
});
test("las consultas independientes son concurrentes y respetan el límite", async () => {
  let active = 0;
  let max = 0;
  const result = await mapConcurrent([1, 2, 3, 4, 5], 2, async (n) => {
    active++;
    max = Math.max(max, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active--;
    return n * 2;
  });
  assert.equal(max, 2);
  assert.deepEqual(result, [2, 4, 6, 8, 10]);
});
