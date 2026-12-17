import type { EconomicsInput, TimeInput, Volume } from "./schemas";

export type TimeWarning =
  | "missing_volume"
  | "missing_active_period"
  | "missing_current_minutes"
  | "missing_future_minutes"
  | "worse_process";

export type TimeImpact = {
  monthlyVolume: number | null;
  currentMinutes: number | null;
  residualMinutes: number | null;
  freedMinutes: number | null;
  capacityValueCents: number | null;
  annualFreedMinutes: number | null;
  annualCapacityValueCents: number | null;
  warnings: TimeWarning[];
};

export type Economics =
  | { status: "pending" }
  | { status: "no_return"; monthlyNetCents: number }
  | { status: "returns"; monthlyNetCents: number; paybackMonths: number | null };

export function monthlyVolume(volume: Volume): number | null {
  if (volume.amount === null) return null;
  if (volume.period === "month") return volume.amount;
  const active = volume.period === "week" ? volume.activeWeeksPerYear : volume.activeDaysPerYear;
  return active === null ? null : (volume.amount * active) / 12;
}

export function timeImpact(input: TimeInput): TimeImpact {
  const volume = monthlyVolume(input.volume);
  const { currentMinutes: now, futureMinutes: next, hourlyCostCents } = input;
  const warnings: TimeWarning[] = [];
  if (input.volume.amount === null) warnings.push("missing_volume");
  else if (volume === null) warnings.push("missing_active_period");
  if (now === null) warnings.push("missing_current_minutes");
  if (next === null) warnings.push("missing_future_minutes");
  if (now !== null && next !== null && next > now) warnings.push("worse_process");

  const currentMinutes = volume !== null && now !== null ? volume * now : null;
  const residualMinutes = volume !== null && next !== null ? volume * next : null;
  const freedMinutes = currentMinutes !== null && residualMinutes !== null ? currentMinutes - residualMinutes : null;
  const capacityValueCents = freedMinutes !== null && hourlyCostCents !== null ? (freedMinutes / 60) * hourlyCostCents : null;

  return {
    monthlyVolume: volume,
    currentMinutes,
    residualMinutes,
    freedMinutes,
    capacityValueCents,
    annualFreedMinutes: freedMinutes === null ? null : freedMinutes * 12,
    annualCapacityValueCents: capacityValueCents === null ? null : capacityValueCents * 12,
    warnings,
  };
}

export function economics(input: EconomicsInput): Economics {
  const { avoidedCostCents, extraMarginCents, recurringCostCents, initialCostCents } = input;
  if (avoidedCostCents === null || extraMarginCents === null || recurringCostCents === null) return { status: "pending" };
  const monthlyNetCents = avoidedCostCents + extraMarginCents - recurringCostCents;
  if (monthlyNetCents <= 0) return { status: "no_return", monthlyNetCents };
  return {
    status: "returns",
    monthlyNetCents,
    paybackMonths: initialCostCents === null ? null : initialCostCents / monthlyNetCents,
  };
}
