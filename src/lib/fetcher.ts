import { clearPrivateCache } from "@/stores/dashboard";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function fetcher([url]: [string, string]) {
  const res = await fetch(url, { cache: "no-store" });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) {
      await clearPrivateCache();
      window.dispatchEvent(new Event("centralita-session-expired"));
    }
    if (res.status === 403) {
      window.dispatchEvent(
        new CustomEvent("centralita-access-denied", {
          detail: body?.error ?? "Esta cuenta no tiene acceso.",
        }),
      );
    }
    throw new ApiError(
      res.status,
      body?.error ?? "No se han podido cargar los datos.",
    );
  }
  if (body === null)
    throw new ApiError(res.status, "La respuesta del servidor no es válida.");
  return body;
}
