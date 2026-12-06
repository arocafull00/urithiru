import { requireAdmin } from "@/lib/auth";
import { errorResponse, HttpError, json } from "@/lib/http";
import { query } from "@/lib/params";
import { listProjects } from "@/lib/vercel";
import { visitorSites, type VisitorSite } from "@/lib/portfolio-visitors";
import { getPortfolioVisitors } from "@/lib/portfolio-visitors-server";
import { isPortfolioProject } from "@/lib/portfolio-project";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { teamId, projectId, period } = query(request);
    const params = new URL(request.url).searchParams;
    const site = params.get("site") ?? "all";
    const page = Number(params.get("page") ?? 0);
    if (!visitorSites.includes(site as VisitorSite) || !Number.isInteger(page) || page < 0 || page > 100_000) {
      throw new HttpError(400, "Filtros no válidos.");
    }
    if (!process.env.PORTFOLIO_VISITORS_SECRET) throw new HttpError(503, "Falta conectar la medición del porfolio en el servidor.");
    const project = (await listProjects(teamId)).find((item) => item.id === projectId);
    if (!project || !isPortfolioProject(project)) throw new HttpError(404, "Proyecto no encontrado.");
    return json(await getPortfolioVisitors(period, site as VisitorSite, page));
  } catch (error) { return errorResponse(error); }
}
