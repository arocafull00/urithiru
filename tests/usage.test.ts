import test from "node:test";
import assert from "node:assert/strict";
import {
  formatUsage,
  summarizeAnthropic,
  summarizeNeon,
  summarizeVercel,
} from "../src/lib/usage-limits";

test("suma el uso diario de Vercel por métrica", () => {
  const meters = summarizeVercel([
    {
      request_hit_count: 100,
      request_miss_count: 50,
      bandwidth_outgoing_bytes: 1024,
      function_invocation_successful_count: 10,
      function_invocation_error_count: 2,
      function_execution_successful_gb_hours: 0.5,
    },
    { request_hit_count: 25, function_execution_error_gb_hours: 0.25 },
  ]);
  const byId = Object.fromEntries(meters.map((m) => [m.id, m.used]));
  assert.equal(byId["edge-requests"], 175);
  assert.equal(byId["data-transfer"], 1024);
  assert.equal(byId["invocations"], 12);
  assert.equal(byId["function-gb-hours"], 0.75);
});

test("convierte el cómputo de Neon a horas", () => {
  const [compute, storage] = summarizeNeon({
    name: "db",
    compute_time_seconds: 7200,
    synthetic_storage_size: 1000,
  });
  assert.equal(compute.used, 2);
  assert.equal(storage.used, 1000);
});

test("formatea unidades legibles", () => {
  assert.equal(formatUsage(100 * 1024 ** 3, "bytes"), "100 GB");
  assert.equal(formatUsage(5.3 * 1024 ** 3, "bytes"), "5.3 GB");
  assert.equal(formatUsage(1_000_000, "count"), "1 M");
});

test("suma el gasto de Claude por modelo", () => {
  const meters = summarizeAnthropic(
    [
      { modelo: "claude-haiku-5-5", coste: 0.705 },
      { modelo: "claude-opus-5-5", coste: 2.9 },
      { modelo: null, coste: 0.01 },
    ],
    100,
  );
  assert.deepEqual(
    meters.map((m) => [m.label, m.used]),
    [
      ["Gasto del mes", 3.62],
      ["Opus 5.5", 2.9],
      ["Haiku 5.5", 0.71],
      ["Otros", 0.01],
    ],
  );
  assert.equal(meters[0].limit, 100);
  assert.equal(formatUsage(3.62, "usd").replace(/\s/g, " "), "3,62 US$");
});
