import "server-only";
import { vercelFetch } from "./vercel";
import { mapConcurrent } from "./analytics";
import {
  summarizeAnthropic,
  summarizeNeon,
  summarizeScaleway,
  summarizeVercel,
  type AnthropicCostRow,
  type NeonProject,
  type ScalewayConsumption,
  type UsageProvider,
  type UsageResult,
} from "./usage-limits";

const message = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

async function vercelUsage(teamId: string): Promise<UsageProvider> {
  const base: UsageProvider = {
    provider: "vercel",
    name: "Vercel",
    plan: null,
    periodLabel: "Últimos 30 días",
    meters: [],
    error: null,
    dashboardUrl: "https://vercel.com/dashboard/usage",
  };
  try {
    const to = new Date();
    const from = new Date(to.getTime() - 30 * 86_400_000);
    // /v2/usage is the endpoint the dashboard uses; billing charges are empty on Hobby.
    const [team, usage] = await Promise.all([
      teamId
        ? vercelFetch(`/v2/teams/${encodeURIComponent(teamId)}`).then((r) =>
            r.json(),
          )
        : null,
      vercelFetch("/v2/usage", {
        teamId,
        type: "requests",
        from: from.toISOString(),
        to: to.toISOString(),
      }).then((r) => r.json()),
    ]);
    if (!Array.isArray(usage.data))
      throw new Error("Vercel ha devuelto un uso no válido.");
    return {
      ...base,
      plan: team?.billing?.plan ?? null,
      meters: summarizeVercel(usage.data),
      dashboardUrl: team?.slug
        ? `https://vercel.com/${team.slug}/~/usage`
        : base.dashboardUrl,
    };
  } catch (error) {
    return { ...base, error: message(error, "Uso de Vercel no disponible.") };
  }
}

async function neonFetch(
  key: string,
  path: string,
  params: Record<string, string> = {},
) {
  const url = new URL(`/api/v2${path}`, "https://console.neon.tech");
  for (const [name, value] of Object.entries(params))
    if (value) url.searchParams.set(name, value);
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      typeof body.message === "string"
        ? body.message.slice(0, 300)
        : `Neon no está disponible (${response.status}).`,
    );
  return body;
}

async function neonUsage(): Promise<UsageProvider[]> {
  const base: UsageProvider = {
    provider: "neon",
    name: "Neon",
    plan: null,
    periodLabel: "Periodo actual",
    meters: [],
    error: null,
    dashboardUrl: "https://console.neon.tech/app/projects",
  };
  const accounts = ["", "_2", "_3"]
    .map((suffix) => ({
      key: process.env[`NEON_API_KEY${suffix}`] ?? "",
      orgId: process.env[`NEON_ORG_ID${suffix}`] ?? "",
    }))
    .filter((account) => account.key);
  if (!accounts.length)
    return [
      {
        ...base,
        error: "Configura NEON_API_KEY en el servidor para ver el uso de Neon.",
      },
    ];
  const results = await Promise.all(
    accounts.map((account) => neonAccountUsage(base, account)),
  );
  return results.flat();
}

async function neonAccountUsage(
  base: UsageProvider,
  { key, orgId }: { key: string; orgId: string },
): Promise<UsageProvider[]> {
  const fallback = {
    ...base,
    dashboardUrl: orgId
      ? `https://console.neon.tech/app/${orgId}/projects`
      : base.dashboardUrl,
  };
  try {
    const { projects = [] } = await neonFetch(key, "/projects", {
      limit: "50",
      org_id: orgId,
    });
    if (!projects.length)
      return [{ ...fallback, error: "No hay proyectos en Neon." }];
    return await mapConcurrent(
      projects as { id: string; name: string }[],
      4,
      async (p) => {
        const name = `Neon · ${p.name}`;
        const dashboardUrl = `https://console.neon.tech/app/projects/${p.id}`;
        try {
          const { project } = (await neonFetch(
            key,
            `/projects/${encodeURIComponent(p.id)}`,
          )) as { project: NeonProject & { consumption_period_start?: string } };
          const since = project.consumption_period_start
            ? new Date(project.consumption_period_start).toLocaleDateString(
                "es-ES",
                { day: "numeric", month: "short" },
              )
            : null;
          return {
            ...base,
            name,
            dashboardUrl,
            periodLabel: since ? `Desde el ${since}` : base.periodLabel,
            meters: summarizeNeon(project),
          };
        } catch (error) {
          return {
            ...base,
            name,
            dashboardUrl,
            error: message(error, "Uso de Neon no disponible."),
          };
        }
      },
    );
  } catch (error) {
    return [{ ...fallback, error: message(error, "Uso de Neon no disponible.") }];
  }
}

async function scalewayUsage(): Promise<UsageProvider> {
  const base: UsageProvider = {
    provider: "scaleway",
    name: "Scaleway",
    plan: null,
    periodLabel: "Este mes · tramo gratuito y alerta de 2 €",
    meters: [],
    error: null,
    dashboardUrl: "https://console.scaleway.com/billing/consumption",
  };
  const key = process.env.SCALEWAY_SECRET_KEY;
  const organization = process.env.SCALEWAY_ORGANIZATION_ID;
  if (!key || !organization)
    return {
      ...base,
      error:
        "Configura SCALEWAY_SECRET_KEY y SCALEWAY_ORGANIZATION_ID en el servidor para ver el gasto de Scaleway.",
    };
  try {
    const url = new URL("https://api.scaleway.com/billing/v2beta1/consumptions");
    url.searchParams.set("organization_id", organization);
    url.searchParams.set("billing_period", new Date().toISOString().slice(0, 7));
    url.searchParams.set("page_size", "100");
    const response = await fetch(url, {
      headers: { "X-Auth-Token": key, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        typeof body.message === "string"
          ? body.message.slice(0, 300)
          : `Scaleway no está disponible (${response.status}).`,
      );
    if (!Array.isArray(body.consumptions))
      throw new Error("Scaleway ha devuelto un consumo no válido.");
    return {
      ...base,
      meters: summarizeScaleway(body.consumptions as ScalewayConsumption[]),
    };
  } catch (error) {
    return { ...base, error: message(error, "Gasto de Scaleway no disponible.") };
  }
}

async function anthropicUsage(): Promise<UsageProvider> {
  const budget = Number(process.env.ANTHROPIC_MONTHLY_BUDGET_USD) || 100;
  const base: UsageProvider = {
    provider: "anthropic",
    name: "Claude API · Triple A",
    plan: null,
    periodLabel: `Este mes · presupuesto de ${budget} $`,
    meters: [],
    error: null,
    dashboardUrl: "https://platform.claude.com/spending/cost",
  };
  const token = process.env.TRIPLE_A_GASTO_TOKEN;
  if (!token)
    return {
      ...base,
      error:
        "Configura TRIPLE_A_GASTO_TOKEN en el servidor para ver el gasto de la API de Claude.",
    };
  try {
    const response = await fetch(
      process.env.TRIPLE_A_GASTO_URL ||
        "https://triple-a-gestion-prototipo.vercel.app/api/gasto-ia",
      {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      },
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        typeof body.error === "string"
          ? body.error.slice(0, 300)
          : `Triple A no está disponible (${response.status}).`,
      );
    if (!Array.isArray(body.modelos))
      throw new Error("Triple A ha devuelto un gasto no válido.");
    return {
      ...base,
      meters: summarizeAnthropic(body.modelos as AnthropicCostRow[], budget),
    };
  } catch (error) {
    return { ...base, error: message(error, "Gasto de la API de Claude no disponible.") };
  }
}

export async function getUsage(teamId: string): Promise<UsageResult> {
  const [vercel, neon, scaleway, anthropic] = await Promise.all([
    vercelUsage(teamId),
    neonUsage(),
    scalewayUsage(),
    anthropicUsage(),
  ]);
  return {
    providers: [vercel, ...neon, scaleway, anthropic],
    fetchedAt: new Date().toISOString(),
  };
}
