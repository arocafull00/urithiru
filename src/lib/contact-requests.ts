import { z } from "zod";

export const requestStatuses = ["all", "pending", "handled"] as const;
export type RequestFilter = (typeof requestStatuses)[number];
export type RequestStatus = Exclude<RequestFilter, "all">;

const count = z.number().int().nonnegative();
export const contactRequestSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  company: z.string(),
  email: z.string(),
  phone: z.string(),
  message: z.string(),
  source_path: z.string(),
  source_host: z.string(),
  status: z.enum(["pending", "handled"]),
  created_at: z.iso.datetime({ offset: true }),
});
export const contactRequestsSchema = z.object({
  requests: z.array(contactRequestSchema),
  total: count,
  page: z.number().int().positive(),
  pages: z.number().int().positive(),
  summary: z.object({ total: count, pending: count }),
});
export type ContactRequest = z.infer<typeof contactRequestSchema>;
export type ContactRequests = z.infer<typeof contactRequestsSchema>;

export const REQUESTS_PAGE_SIZE = 25;

export function requestsQuery(params: URLSearchParams) {
  const status = params.get("status") ?? "all";
  const q = (params.get("q") ?? "").trim();
  const page = Number(params.get("page") ?? 1);
  if (!requestStatuses.includes(status as RequestFilter) || q.length > 120 || !Number.isInteger(page) || page < 1 || page > 100_000)
    return null;
  return { status: status as RequestFilter, q, page };
}
