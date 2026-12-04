import { requireAdmin } from "@/lib/auth";
import { isClinicProject } from "@/lib/clinic-contacts";
import { getClinicContacts } from "@/lib/clinic-contacts-server";
import { errorResponse, HttpError, json } from "@/lib/http";
import { query } from "@/lib/params";
import { listProjects } from "@/lib/vercel";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { teamId, projectId, period } = query(request);
    const project = (await listProjects(teamId)).find((item) => item.id === projectId);
    if (!project || !isClinicProject(project)) throw new HttpError(404, "Proyecto no encontrado.");
    if (!project.analyticsEnabled) throw new HttpError(503, "Activa Web Analytics en este proyecto de Vercel para medir los contactos.");
    return json(await getClinicContacts(projectId, teamId, period));
  } catch (error) {
    return errorResponse(error);
  }
}
