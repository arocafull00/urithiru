import { requireAdmin } from "@/lib/auth";
import { requestsQuery } from "@/lib/contact-requests";
import { getContactRequests } from "@/lib/contact-requests-server";
import { errorResponse, HttpError, json } from "@/lib/http";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const query = requestsQuery(new URL(request.url).searchParams);
    if (!query) throw new HttpError(400, "Filtros no válidos.");
    return json(await getContactRequests(query));
  } catch (error) { return errorResponse(error); }
}
