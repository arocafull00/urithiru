import { requireAdmin } from "@/lib/auth";
import { getLogs } from "@/lib/logs";
import { errorResponse, json } from "@/lib/http";
import { query } from "@/lib/params";
export const maxDuration = 60;
export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { teamId, projectId, period } = query(request);
    const errorsOnly = new URL(request.url).searchParams.get("errors") === "1";
    return json(await getLogs(teamId, projectId, period, errorsOnly));
  } catch (error) {
    return errorResponse(error);
  }
}
