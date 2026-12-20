import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { isClerkAuthInfo } from "@clerk/mcp-tools/next";
import type { McpServer, ServerContext, ToolCallback } from "@modelcontextprotocol/server";
import { z } from "zod";
import { checkAdmin } from "./auth";
import { HttpError } from "./http";
import { getDashboard, getDetails, listProjects, listTeams } from "./vercel";
import { getLogs } from "./logs";
import { getUsage } from "./usage";
import { readActivity } from "./activity";
import { activityDate } from "./activity-data";
import { diariamenteSurface } from "./acquisition";
import { getAcquisition } from "./acquisition-server";
import { getSignupSummary } from "./signup-acquisition";
import { funnelSites } from "./portfolio-funnel";
import { getPortfolioFunnel } from "./portfolio-funnel-server";
import { visitorSites } from "./portfolio-visitors";
import { getPortfolioVisitors } from "./portfolio-visitors-server";
import type { Project } from "./types";

const periodo = z
  .union([z.literal(1), z.literal(7), z.literal(30)])
  .default(7)
  .describe("Días hacia atrás: 1, 7 o 30.");
const equipo = z
  .string()
  .regex(/^team_[a-zA-Z0-9]+$/)
  .optional()
  .describe("ID del equipo de Vercel (team_...). Si se omite, el equipo por defecto.");
const proyecto = z.string().min(1).describe("ID o nombre del proyecto de Vercel.");

const team = (value?: string) => value ?? process.env.VERCEL_TEAM_ID ?? "";

async function findProject(teamId: string, ref: string, accept: (p: Project) => boolean = () => true) {
  const needle = ref.trim().toLowerCase();
  const project = (await listProjects(teamId)).find(
    (p) => (p.id === ref || p.name.toLowerCase() === needle) && accept(p),
  );
  if (!project) throw new HttpError(404, `Proyecto no encontrado: ${ref}.`);
  return project;
}

async function requireMcpAdmin(authInfo: Parameters<typeof isClerkAuthInfo>[0]) {
  if (!isClerkAuthInfo(authInfo)) throw new HttpError(401, "Inicia sesión para continuar.");
  const { userId } = authInfo.extra;
  await checkAdmin(userId, async () => (await clerkClient()).users.getUser(userId));
}

function fail(error: unknown) {
  if (!(error instanceof HttpError))
    console.error("Urithiru MCP tool failed", error instanceof Error ? error.name : "UnknownError");
  const text = error instanceof HttpError ? error.message : "No se ha podido consultar la fuente. Inténtalo de nuevo.";
  return { content: [{ type: "text" as const, text }], isError: true };
}

export function registerTools(server: McpServer) {
  function tool<S extends z.ZodObject>(
    name: string,
    title: string,
    description: string,
    inputSchema: S,
    run: (args: z.infer<S>) => Promise<unknown>,
  ) {
    server.registerTool(
      name,
      { title, description, inputSchema, annotations: { readOnlyHint: true, openWorldHint: false } },
      (async (args: z.infer<S>, ctx: ServerContext) => {
        try {
          await requireMcpAdmin(ctx.http?.authInfo);
          return { content: [{ type: "text" as const, text: JSON.stringify(await run(args)) }] };
        } catch (error) {
          return fail(error);
        }
      }) as unknown as ToolCallback<S>,
    );
  }

  tool("equipos", "Equipos", "Lista los equipos de Vercel accesibles.", z.object({}), () => listTeams());

  tool(
    "proyectos",
    "Proyectos",
    "Lista los proyectos de Vercel de un equipo con su dominio, framework y estado del último despliegue.",
    z.object({ equipo }),
    async ({ equipo }) =>
      (await listProjects(team(equipo))).map((p) => ({
        id: p.id,
        name: p.name,
        domain: p.domain,
        framework: p.framework,
        deploymentState: p.deploymentState,
        updatedAt: new Date(p.updatedAt).toISOString(),
        analyticsEnabled: p.analyticsEnabled,
      })),
  );

  tool(
    "resumen",
    "Resumen de tráfico",
    "Páginas vistas y visitantes por proyecto en el periodo, con el periodo anterior para comparar y el estado del despliegue.",
    z.object({
      periodo,
      equipo,
      incluir_serie: z.boolean().default(false).describe("Incluye la serie temporal por proyecto (por horas con 1 día, por días con 7 o 30)."),
    }),
    async ({ periodo, equipo, incluir_serie }) => {
      const dashboard = await getDashboard(team(equipo), periodo);
      const projects = dashboard.projects
        .map((p) => ({
          id: p.id,
          name: p.name,
          domain: p.domain,
          deploymentState: p.deploymentState,
          pageviews: p.analytics?.pageviews ?? null,
          visitors: p.analytics?.visitors ?? null,
          previous: p.analytics?.previous ?? null,
          analyticsEnabled: p.analyticsEnabled,
          analyticsError: p.analyticsError,
          ...(incluir_serie && p.analytics ? { series: p.analytics.series } : {}),
        }))
        .sort((a, b) => (b.pageviews ?? -1) - (a.pageviews ?? -1));
      return {
        since: dashboard.since,
        until: dashboard.until,
        team: dashboard.teamSlug,
        totals: {
          pageviews: projects.reduce((sum, p) => sum + (p.pageviews ?? 0), 0),
          visitors: projects.reduce((sum, p) => sum + (p.visitors ?? 0), 0),
        },
        projects,
      };
    },
  );

  tool(
    "analytics_proyecto",
    "Analytics de un proyecto",
    "Desglose de un proyecto por páginas, dominios, fuentes de tráfico, países y dispositivos.",
    z.object({ proyecto, periodo, equipo }),
    async ({ proyecto, periodo, equipo }) => {
      const teamId = team(equipo);
      const project = await findProject(teamId, proyecto);
      return { project: project.name, ...(await getDetails(project.id, teamId, periodo)) };
    },
  );

  tool(
    "logs",
    "Logs y errores",
    "Logs de Vercel, Sentry y Supabase, del más reciente al más antiguo. Usa solo_errores para ver únicamente fallos.",
    z.object({
      periodo,
      proyecto: proyecto.optional().describe("ID o nombre del proyecto. Si se omite, todos."),
      solo_errores: z.boolean().default(false),
      limite: z.number().int().min(1).max(500).default(100).describe("Máximo de entradas devueltas."),
      equipo,
    }),
    async ({ periodo, proyecto, solo_errores, limite, equipo }) => {
      const teamId = team(equipo);
      const projectId = proyecto ? (await findProject(teamId, proyecto)).id : "";
      const result = await getLogs(teamId, projectId, periodo, solo_errores);
      return {
        mode: result.mode,
        total: result.logs.length,
        truncated: result.truncated || result.logs.length > limite,
        issues: result.issues,
        logs: result.logs.slice(0, limite).map((log) => ({ ...log, timestamp: new Date(log.timestamp).toISOString() })),
      };
    },
  );

  tool(
    "actividad",
    "Actividad de GitHub",
    "Resumen diario de commits por proyecto en GitHub y las fechas con resumen guardado.",
    z.object({ fecha: z.string().optional().describe("Fecha YYYY-MM-DD (hora de Madrid). Por defecto, hoy.") }),
    ({ fecha }) => readActivity(activityDate(fecha ?? null)),
  );

  tool(
    "uso",
    "Uso y gasto",
    "Consumo de Vercel, Neon y Scaleway frente a sus límites, y gasto del mes en Scaleway y en la API de Claude.",
    z.object({ equipo }),
    ({ equipo }) => getUsage(team(equipo)),
  );

  tool(
    "captacion_diariamente",
    "Captación de Diariamente",
    "Visitas a un proyecto de Diariamente por canal (LinkedIn, Instagram, Facebook, web) y plataforma.",
    z.object({ proyecto, periodo, equipo }),
    async ({ proyecto, periodo, equipo }) => {
      const teamId = team(equipo);
      const project = await findProject(teamId, proyecto, (p) => Boolean(diariamenteSurface(p)));
      if (!project.analyticsEnabled) throw new HttpError(503, "Web Analytics no está activo en este proyecto.");
      return getAcquisition(project.id, teamId, periodo);
    },
  );

  tool(
    "altas_diariamente",
    "Altas de Diariamente",
    "Número de registros en Diariamente por canal, plataforma y landing de entrada (solo cifras agregadas).",
    z.object({
      periodo: z
        .union([z.literal(0), z.literal(1), z.literal(7), z.literal(30)])
        .default(7)
        .describe("Días hacia atrás: 1, 7 o 30; 0 para todas las fechas."),
    }),
    ({ periodo }) => getSignupSummary(periodo),
  );

  tool(
    "embudo_portfolio",
    "Embudo del porfolio",
    "Embudo de contacto del porfolio en PostHog: visitas, casos vistos, destinos y fuentes.",
    z.object({ periodo, web: z.enum(funnelSites).default("all") }),
    ({ periodo, web }) => getPortfolioFunnel(periodo, web),
  );

  tool(
    "visitantes_portfolio",
    "Visitantes del porfolio",
    "Totales de visitantes del porfolio (nuevos y recurrentes) y desglose por dispositivo.",
    z.object({ periodo, web: z.enum(visitorSites).default("all") }),
    async ({ periodo, web }) => {
      const { totals, devices, measuredSince, since, until } = await getPortfolioVisitors(periodo, web, 0);
      return { totals, devices, measuredSince, since, until };
    },
  );
}
