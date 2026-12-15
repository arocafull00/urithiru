export type UsageMeter = {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit: "count" | "bytes" | "hours" | "eur";
};
export type UsageProvider = {
  provider: "vercel" | "neon" | "scaleway";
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
  functionGbHours: 100,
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
      label: "Ejecución de funciones (GB-h)",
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

export function formatUsage(value: number, unit: UsageMeter["unit"]) {
  if (unit === "eur")
    return value.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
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
