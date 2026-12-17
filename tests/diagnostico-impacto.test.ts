import { test } from "node:test";
import assert from "node:assert/strict";
import { economics, monthlyVolume, timeImpact } from "../src/lib/diagnostico/impacto";
import { formatDuration, formatEuros, formatMonths } from "../src/lib/diagnostico/formato";
import { economicsInputSchema, timeInputSchema } from "../src/lib/diagnostico/schemas";

const invoices = timeInputSchema.parse({
  volume: { period: "month", amount: 400 },
  currentMinutes: 5,
  futureMinutes: 1,
  hourlyCostCents: 1800,
});

test("invoice scenario frees 26 h 40 min worth 480 € of capacity", () => {
  const result = timeImpact(invoices);
  assert.equal(formatDuration(result.currentMinutes!), "33 h 20 min");
  assert.equal(formatDuration(result.residualMinutes!), "6 h 40 min");
  assert.equal(formatDuration(result.freedMinutes!), "26 h 40 min");
  assert.equal(formatEuros(result.capacityValueCents!), "480 €");
  assert.equal(formatDuration(result.annualFreedMinutes!), "320 h");
  assert.equal(formatEuros(result.annualCapacityValueCents!), "5.760 €");
  assert.deepEqual(result.warnings, []);
});

test("capacity value is not cash: payback stays pending without avoided costs", () => {
  const pending = economics({ avoidedCostCents: null, extraMarginCents: null, recurringCostCents: 3000, initialCostCents: 150000 });
  assert.deepEqual(pending, { status: "pending" });
});

test("180 € avoided minus 30 € recurring pays back 1.500 € in 10 months", () => {
  const result = economics({ avoidedCostCents: 18000, extraMarginCents: 0, recurringCostCents: 3000, initialCostCents: 150000 });
  assert.ok(result.status === "returns");
  assert.equal(result.monthlyNetCents, 15000);
  assert.equal(result.paybackMonths, 10);
  assert.equal(formatMonths(result.paybackMonths!), "10 meses");
  assert.equal(formatMonths(1500 / 450), "3,3 meses");
});

test("zero or negative net benefit does not return the investment", () => {
  assert.deepEqual(economics({ avoidedCostCents: 3000, extraMarginCents: 0, recurringCostCents: 3000, initialCostCents: 150000 }), { status: "no_return", monthlyNetCents: 0 });
  assert.equal(economics({ avoidedCostCents: 1000, extraMarginCents: 0, recurringCostCents: 3000, initialCostCents: null }).status, "no_return");
  const unknownInitial = economics({ avoidedCostCents: 18000, extraMarginCents: 0, recurringCostCents: 0, initialCostCents: null });
  assert.deepEqual(unknownInitial, { status: "returns", monthlyNetCents: 18000, paybackMonths: null });
});

test("weekly and daily volume use active periods per year", () => {
  assert.equal(monthlyVolume({ period: "week", amount: 30, activeWeeksPerYear: 46 }), 115);
  assert.equal(monthlyVolume({ period: "day", amount: 10, activeDaysPerYear: 222 }), 185);
  assert.equal(monthlyVolume({ period: "week", amount: 30, activeWeeksPerYear: null }), null);
  const result = timeImpact({ ...invoices, volume: { period: "week", amount: 30, activeWeeksPerYear: null } });
  assert.equal(result.freedMinutes, null);
  assert.deepEqual(result.warnings, ["missing_active_period"]);
});

test("unknown values stay null and observed zero is valid", () => {
  const unknown = timeImpact({ volume: { period: "month", amount: null }, currentMinutes: 5, futureMinutes: null, hourlyCostCents: null });
  assert.equal(unknown.currentMinutes, null);
  assert.deepEqual(unknown.warnings, ["missing_volume", "missing_future_minutes"]);

  const zero = timeImpact({ ...invoices, volume: { period: "month", amount: 0 } });
  assert.equal(zero.freedMinutes, 0);
  assert.equal(zero.capacityValueCents, 0);
  assert.deepEqual(zero.warnings, []);
});

test("hours are shown without labour cost", () => {
  const result = timeImpact({ ...invoices, hourlyCostCents: null });
  assert.equal(formatDuration(result.freedMinutes!), "26 h 40 min");
  assert.equal(result.capacityValueCents, null);
});

test("warns when the estimate makes the process slower", () => {
  const result = timeImpact({ ...invoices, futureMinutes: 7 });
  assert.deepEqual(result.warnings, ["worse_process"]);
  assert.equal(formatDuration(result.freedMinutes!), "−13 h 20 min");
});

test("schemas reject impossible inputs and unknown keys", () => {
  assert.throws(() => timeInputSchema.parse({ ...invoices, currentMinutes: -1 }));
  assert.throws(() => timeInputSchema.parse({ ...invoices, hourlyCostCents: 18.5 }));
  assert.throws(() => timeInputSchema.parse({ ...invoices, savingPercent: 0.8 }));
  assert.throws(() => timeInputSchema.parse({ ...invoices, volume: { period: "year", amount: 1 } }));
  assert.throws(() => economicsInputSchema.parse({ avoidedCostCents: -100, extraMarginCents: 0, recurringCostCents: 0, initialCostCents: 0 }));
});
