import { requireAdmin } from "@/lib/auth";
import { whatsAppAlertsStatus } from "@/lib/error-alerts";
import { errorResponse, json } from "@/lib/http";

export async function GET() {
  try {
    await requireAdmin();
    return json(await whatsAppAlertsStatus());
  } catch (error) {
    return errorResponse(error);
  }
}
