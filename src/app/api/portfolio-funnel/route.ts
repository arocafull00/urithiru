import { requireAdmin } from "@/lib/auth";
import { errorResponse, HttpError, json } from "@/lib/http";
import { query } from "@/lib/params";
import { listProjects } from "@/lib/vercel";
import { isPortfolioProject } from "@/lib/portfolio-project";
import { funnelSites, type FunnelSite } from "@/lib/portfolio-funnel";
import { getPortfolioFunnel } from "@/lib/portfolio-funnel-server";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { teamId, projectId, period } = query(request);
    const site = new URL(request.url).searchParams.get("site") ?? "all";
    if (!funnelSites.includes(site as FunnelSite)) throw new HttpError(400, "Filtros no válidos.");
    const project = (await listProjects(teamId)).find((item) => item.id === projectId);
    if (!project || !isPortfolioProject(project)) throw new HttpError(404, "Proyecto no encontrado.");
    return json(await getPortfolioFunnel(period, site as FunnelSite));
  } catch (error) { return errorResponse(error); }
}
