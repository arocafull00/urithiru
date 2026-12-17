import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { setContactRequestStatus } from "@/lib/contact-requests-server";
import { errorResponse, HttpError, json } from "@/lib/http";

const body = z.strictObject({ status: z.enum(["pending", "handled"]) });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    if (request.headers.get("origin") !== new URL(request.url).origin) throw new HttpError(403, "Origen no permitido.");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) throw new HttpError(400, "Solicitud no válida.");
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, "Estado no válido.");
    await setContactRequestStatus(id, parsed.data.status);
    return json({ id, status: parsed.data.status });
  } catch (error) { return errorResponse(error); }
}
