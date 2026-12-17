import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCatalog } from "../src/lib/diagnostico/catalogo";
import { CASE_LINKS, TOOL_LINKS } from "../src/lib/diagnostico/enlaces";
import { AREAS, METRICS } from "../src/lib/diagnostico/schemas";

const raw = JSON.parse(readFileSync(new URL("../src/lib/diagnostico/catalogo.json", import.meta.url), "utf8"));
const refs = { cases: Object.keys(CASE_LINKS), tools: Object.keys(TOOL_LINKS) };

test("catalog parses with known portfolio cases and tools", () => {
  const catalog = parseCatalog(raw, refs);
  assert.equal(catalog.items.length, 30);
  assert.equal(new Set(catalog.items.map((item) => item.id)).size, 30);
  assert.deepEqual(new Set(catalog.items.map((item) => item.area)), new Set(AREAS));
  assert.ok(catalog.items.every((item) => METRICS.includes(item.metric)));
  assert.ok(catalog.items.every((item) => item.keywords.length > 0));
});

test("catalog rejects duplicates and unknown references", () => {
  const first = raw.items[0];
  assert.throws(() => parseCatalog({ ...raw, items: [first, first] }, refs), /Duplicate id: redes/);
  assert.throws(() => parseCatalog({ ...raw, items: [{ ...first, caseSlugs: ["no-existe"] }] }, refs), /unknown case no-existe/);
  assert.throws(() => parseCatalog({ ...raw, items: [{ ...first, toolSlugs: ["no-existe"] }] }, refs), /unknown tool no-existe/);
});

test("catalog rejects unknown fields and areas", () => {
  const first = raw.items[0];
  assert.throws(() => parseCatalog({ ...raw, items: [{ ...first, extra: true }] }, refs));
  assert.throws(() => parseCatalog({ ...raw, items: [{ ...first, area: "ventas" }] }, refs));
  assert.throws(() => parseCatalog({ ...raw, items: [{ ...first, questions: ["Solo una"] }] }, refs));
});
