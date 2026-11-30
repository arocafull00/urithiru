import { requireAdmin } from "@/lib/auth";
import { getUsage } from "@/lib/usage";
import { errorResponse, json } from "@/lib/http";
import { query } from "@/lib/params";
export const maxDuration = 30;
export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { teamId } = query(request);
    return json(await getUsage(teamId));
  } catch (error) {
    return errorResponse(error);
  }
}
