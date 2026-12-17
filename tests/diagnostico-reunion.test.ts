import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalogSchema, draftSchema, type CatalogItem } from "../src/lib/diagnostico/schemas";
import { normalize, searchCatalog } from "../src/lib/diagnostico/busqueda";
import { customOpportunity, emptyDraft, opportunityFromCatalog } from "../src/lib/diagnostico/borrador";
import { toClientReport, type ReportContext } from "../src/lib/diagnostico/informe";

const catalog = catalogSchema.parse(JSON.parse(readFileSync(new URL("../src/lib/diagnostico/catalogo.json", import.meta.url), "utf8")));
const item = (id: string) => catalog.items.find((entry) => entry.id === id) as CatalogItem;
const ids = (query: string) => searchCatalog(catalog.items, query).map((entry) => entry.id);

const context: ReportContext = {
  catalog: Object.fromEntries(catalog.items.map((entry) => [entry.id, { caseSlugs: entry.caseSlugs, toolSlugs: entry.toolSlugs }])),
  cases: { "triple-a-gestion": { label: "Triple A Gestión", href: "https://adrianrocafulldev.es/casos/triple-a-gestion" } },
  tools: { pactalo: { label: "Páctalo", href: "https://adrianrocafulldev.es/pactalo" } },
};

test("search ignores case and accents and ranks symptoms first", () => {
  assert.equal(normalize("FACTURÁS  y Más"), "facturas y mas");
  assert.equal(ids("facturas")[0], "facturas");
  assert.equal(ids("FACTURÁS")[0], "facturas");
  assert.equal(ids("se me escapan mensajes")[0], "mensajes");
  assert.deepEqual(ids("presupuestos").slice(0, 2).sort(), ["preparar-presupuestos", "presupuestos"]);
  assert.equal(ids("impagos")[0], "cobros");
  assert.ok(ids("whatsapp").includes("equipo-chat"));
  assert.deepEqual(ids("de la"), []);
  assert.deepEqual(ids("xyzzy"), []);
});

function meeting() {
  const draft = emptyDraft(catalog.version, "2026-12-17");
  const invoices = opportunityFromCatalog(item("facturas"), "op-facturas");
  invoices.time = { volume: { period: "month", amount: 400 }, currentMinutes: 5, futureMinutes: 1, hourlyCostCents: 1800 };
  invoices.evidence = { source: "sample", sampleSize: 10, period: "noviembre" };
  invoices.answers = ["RESPUESTA-PRIVADA", ""];
  invoices.reason = "RAZON-PRIVADA";
  invoices.group = "act";
  invoices.options[0].selected = true;
  invoices.options[0].recommended = true;
  invoices.options[1].selected = true;
  const documents = opportunityFromCatalog(item("documentos"), "op-documentos");
  const postponed = { ...customOpportunity("Rehacer la web", "op-web"), group: "postpone" as const };
  const review = { ...opportunityFromCatalog(item("pedir-resenas"), "op-resenas"), group: "act" as const };
  review.observation = { indicator: "Reseñas pedidas", current: "0 de 40", target: "40 de 40", reviewDate: "2027-01-15" };
  Object.assign(draft, {
    company: "Asesoría de prueba",
    opportunities: [invoices, documents, postponed, review],
    primaryId: "op-facturas",
    finding: "La captura de facturas ocupa la mayor parte del tiempo administrativo.",
    decision: { kind: "sample", owner: "Laura", dueDate: "2027-01-10" },
    internalNotes: "NOTA-PRIVADA-DE-PRUEBA",
  });
  return draftSchema.parse(draft);
}

test("client report shows the priority with units and certainty", () => {
  const report = toClientReport(meeting(), context);
  assert.equal(report.date, "17 de diciembre de 2026");
  assert.equal(report.primary?.symptom, "Paso las facturas a mano a una hoja de cálculo");
  assert.equal(report.primary?.certainty, "Lo vimos en una muestra de 10 · noviembre");
  assert.deepEqual(report.primary?.impact, {
    kind: "time",
    current: "33 h 20 min al mes",
    residual: "6 h 40 min al mes",
    freed: "26 h 40 min al mes",
    capacityValue: "480 € al mes",
    warnings: [],
  });
  assert.deepEqual(report.primary?.options.map((option) => [option.level, option.recommended]), [["Básico", true], ["Profesional", false]]);
  assert.deepEqual(report.relatedCase, context.cases["triple-a-gestion"]);
  assert.deepEqual(report.nextStep, { decision: "Probar con una muestra", owner: "Laura", dueDate: "10 de enero de 2027" });
});

test("annex keeps at most two non-postponed alternatives, actions first", () => {
  const report = toClientReport(meeting(), context);
  assert.deepEqual(report.others.map((other) => other.symptom), [
    "Tengo pocas reseñas en Google aunque la gente sale contenta",
    "Pierdo tiempo pidiendo documentos a mis clientes",
  ]);
  assert.equal(report.others[0].impact.kind, "indicator");
  assert.equal(report.others[1].certainty, "Sin medir");
  assert.deepEqual(report.others[1].impact.kind === "time" && report.others[1].impact.warnings, [
    "Falta el volumen", "Faltan los minutos actuales", "Faltan los minutos tras el cambio",
  ]);
});

test("private meeting notes never reach the client report", () => {
  const serialized = JSON.stringify(toClientReport(meeting(), context));
  for (const secret of ["NOTA-PRIVADA-DE-PRUEBA", "RESPUESTA-PRIVADA", "RAZON-PRIVADA", "Rehacer la web"]) {
    assert.ok(!serialized.includes(secret), secret);
  }
});

test("report without priority or decision stays pending", () => {
  const draft = { ...meeting(), primaryId: null, decision: { kind: null, owner: "", dueDate: "" } };
  const report = toClientReport(draft, context);
  assert.equal(report.primary, null);
  assert.equal(report.relatedCase, null);
  assert.equal(report.nextStep, null);
  const none = toClientReport({ ...draft, decision: { kind: "none", owner: "Laura", dueDate: "2027-01-10" } }, context);
  assert.deepEqual(none.nextStep, { decision: "Sin proyecto", owner: "", dueDate: null });
});

test("draft schema rejects broken files", () => {
  const draft = meeting();
  assert.throws(() => draftSchema.parse({ ...draft, primaryId: "no-existe" }));
  assert.throws(() => draftSchema.parse({ ...draft, extra: 1 }));
  assert.throws(() => draftSchema.parse({ ...draft, opportunities: [draft.opportunities[0], draft.opportunities[0]] }));
  const twoRecommended = structuredClone(draft);
  twoRecommended.opportunities[0].options[1].recommended = true;
  assert.throws(() => draftSchema.parse(twoRecommended));
  assert.throws(() => draftSchema.parse({ ...draft, date: "17/12/2026" }));
});
