import "server-only";
import { contactRequestsSchema, type RequestFilter, type RequestStatus } from "./contact-requests";
import { HttpError } from "./http";

function portfolio(path: string) {
  const secret = process.env.PORTFOLIO_VISITORS_SECRET;
  if (!secret) throw new HttpError(503, "Falta conectar el porfolio en el servidor.");
  const url = new URL(path, process.env.PORTFOLIO_API_URL || "https://adrianrocafulldev.es");
  return { url, headers: { Authorization: `Bearer ${secret}` } };
}

export async function getContactRequests(query: { status: RequestFilter; q: string; page: number }) {
  const { url, headers } = portfolio("/api/contact-requests");
  url.search = new URLSearchParams({ status: query.status, q: query.q, page: String(query.page) }).toString();
  const response = await fetch(url, { headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new HttpError(502, "No se pudieron consultar las solicitudes del porfolio.");
  return contactRequestsSchema.parse(await response.json());
}

export async function setContactRequestStatus(id: string, status: RequestStatus) {
  const { url, headers } = portfolio(`/api/contact-requests/${encodeURIComponent(id)}`);
  const response = await fetch(url, {
    method: "PATCH",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404) throw new HttpError(404, "La solicitud ya no existe.");
  if (!response.ok) throw new HttpError(502, "No se pudo actualizar la solicitud.");
}
