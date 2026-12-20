export type UsageMeter = {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit: "count" | "bytes" | "hours" | "eur" | "usd";
};
export type UsageProvider = {
  provider: "vercel" | "neon" | "scaleway" | "anthropic";
  name: string;
  plan: string | null;
  periodLabel: string;
  meters: UsageMeter[];
  error: string | null;
  dashboardUrl: string;
};
export type UsageResult = {
  providers: UsageProvider[];
  fetchedAt: string;
};

const GB = 1024 ** 3;
// Hobby limits published by Vercel; the API returns usage but not the quota.
export const VERCEL_HOBBY_LIMITS = {
  edgeRequests: 1_000_000,
  dataTransfer: 100 * GB,
  invocations: 1_000_000,
  functionGbHours: 360,
};
// Neon Free plan limits per project and month.
export const NEON_FREE_LIMITS = {
  computeHours: 100,
  storage: 0.5 * GB,
  dataTransfer: 5 * GB,
};

type VercelDay = Record<string, unknown>;
export function summarizeVercel(days: VercelDay[]): UsageMeter[] {
  const sum = (key: string) =>
    days.reduce(
      (n, day) => n + (typeof day[key] === "number" ? (day[key] as number) : 0),
      0,
    );
  const l = VERCEL_HOBBY_LIMITS;
  return [
    {
      id: "edge-requests",
      label: "Edge requests",
      used: sum("request_hit_count") + sum("request_miss_count"),
      limit: l.edgeRequests,
      unit: "count",
    },
    {
      id: "data-transfer",
      label: "Transferencia de datos",
      used: sum("bandwidth_outgoing_bytes"),
      limit: l.dataTransfer,
      unit: "bytes",
    },
    {
      id: "invocations",
      label: "Invocaciones de funciones",
      used:
        sum("function_invocation_successful_count") +
        sum("function_invocation_error_count") +
        sum("function_invocation_timeout_count"),
      limit: l.invocations,
      unit: "count",
    },
    {
      id: "function-gb-hours",
      label: "Memoria de funciones (GB-h)",
      used:
        sum("function_execution_successful_gb_hours") +
        sum("function_execution_error_gb_hours") +
        sum("function_execution_timeout_gb_hours"),
      limit: l.functionGbHours,
      unit: "hours",
    },
  ];
}

export type NeonProject = {
  name: string;
  compute_time_seconds?: number;
  synthetic_storage_size?: number;
  data_transfer_bytes?: number;
};
export function summarizeNeon(project: NeonProject): UsageMeter[] {
  const l = NEON_FREE_LIMITS;
  return [
    {
      id: "compute",
      label: "Cómputo (CU-h)",
      used: (project.compute_time_seconds ?? 0) / 3600,
      limit: l.computeHours,
      unit: "hours",
    },
    {
      id: "storage",
      label: "Almacenamiento",
      used: project.synthetic_storage_size ?? 0,
      limit: l.storage,
      unit: "bytes",
    },
    {
      id: "transfer",
      label: "Transferencia de datos",
      used: project.data_transfer_bytes ?? 0,
      limit: l.dataTransfer,
      unit: "bytes",
    },
  ];
}

export const SCALEWAY_LIMITS = {
  jobsCpuSeconds: 200_000,
  jobsMemoryGbSeconds: 400_000,
  monthlyBudget: 2,
};

export type ScalewayConsumption = {
  value: { units: number | string; nanos: number };
  unit: string;
  billed_quantity: string;
};
export function summarizeScaleway(items: ScalewayConsumption[]): UsageMeter[] {
  const quantity = (unit: string) =>
    items
      .filter((item) => item.unit === unit)
      .reduce((n, item) => n + Number(item.billed_quantity), 0);
  const spent = items.reduce(
    (n, item) => n + Number(item.value.units) + item.value.nanos / 1e9,
    0,
  );
  const l = SCALEWAY_LIMITS;
  return [
    {
      id: "jobs-cpu",
      label: "Serverless Jobs · CPU (vCPU·s)",
      used: quantity("vcpu_s"),
      limit: l.jobsCpuSeconds,
      unit: "count",
    },
    {
      id: "jobs-memory",
      label: "Serverless Jobs · memoria (GB·s)",
      used: quantity("gb_s"),
      limit: l.jobsMemoryGbSeconds,
      unit: "count",
    },
    {
      id: "spend",
      label: "Gasto del mes",
      used: Math.max(0, Math.round(spent * 100) / 100),
      limit: l.monthlyBudget,
      unit: "eur",
    },
  ];
}

export type AnthropicCostRow = { modelo: string | null; coste: number };
const modelName = (model: string | null) => {
  if (!model) return "Otros";
  const [family, ...version] = model.replace(/^claude-/, "").split("-");
  return `${family.charAt(0).toUpperCase()}${family.slice(1)} ${version.join(".")}`.trim();
};
export function summarizeAnthropic(
  rows: AnthropicCostRow[],
  budget: number,
): UsageMeter[] {
  const byModel = new Map<string, number>();
  for (const row of rows) {
    const name = modelName(row.modelo);
    byModel.set(name, (byModel.get(name) ?? 0) + row.coste);
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  const models = [...byModel].sort((a, b) => b[1] - a[1]);
  return [
    {
      id: "spend",
      label: "Gasto del mes",
      used: round(models.reduce((n, [, spent]) => n + spent, 0)),
      limit: budget,
      unit: "usd",
    },
    ...models.map(([name, spent]) => ({
      id: `model:${name}`,
      label: name,
      used: round(spent),
      limit: budget,
      unit: "usd" as const,
    })),
  ];
}

export function formatUsage(value: number, unit: UsageMeter["unit"]) {
  if (unit === "eur" || unit === "usd")
    return value.toLocaleString("es-ES", {
      style: "currency",
      currency: unit === "eur" ? "EUR" : "USD",
    });
  if (unit === "bytes") {
    if (value >= GB) return `${(value / GB).toFixed(value >= 10 * GB ? 0 : 1)} GB`;
    return `${Math.round(value / 1024 ** 2)} MB`;
  }
  if (unit === "hours")
    return `${value.toLocaleString("es-ES", { maximumFractionDigits: 1 })} h`;
  if (value >= 1_000_000)
    return `${(value / 1_000_000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} M`;
  if (value >= 1000)
    return `${(value / 1000).toLocaleString("es-ES", { maximumFractionDigits: 0 })} k`;
  return value.toLocaleString("es-ES");
}
