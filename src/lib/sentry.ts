import "server-only";
import { parseProjectMap, selectOwners, sentryLog } from "./sources";
import type { LogEntry, LogResult, Period, Project } from "./types";
import { HttpError } from "./http";
import type { ErrorCount } from "./error-alerts-data";
import { ownerOf } from "./sources";

export const sentryConfigured = () =>
  Boolean(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG);

export async function getSentryErrorCounts(projects: Project[], since: Date, until: Date): Promise<ErrorCount[]> {
  const org = encodeURIComponent(process.env.SENTRY_ORG!);
  const params = new URLSearchParams({ dataset: "errors", query: "level:[error,fatal]",
    start: since.toISOString(), end: until.toISOString(), per_page: "100" });
  params.append("field", "project");
  params.append("field", "count()");
  const body = await sentryFetch(`/api/0/organizations/${org}/events/?${params}`);
  if (!Array.isArray(body.data) || body.data.length >= 100)
    throw new Error("Sentry: recuento incompleto o desconocido.");
  const map = parseProjectMap(process.env.SENTRY_PROJECTS);
  return body.data.map((row: Record<string, unknown>) => {
    const slug = String(row.project ?? "");
    const count = Number(row["count()"]);
    if (!slug || !Number.isFinite(count) || count < 0) throw new Error("Sentry: recuento no válido.");
    const owner = ownerOf({ key: slug, name: slug }, projects, map, "sentry");
    return { source: "sentry", projectId: owner.id, projectName: owner.name, count };
  });
}

export async function getSentryNewIssueCounts(projects: Project[], since: Date, until: Date): Promise<ErrorCount[]> {
  const org = encodeURIComponent(process.env.SENTRY_ORG!);
  const params = new URLSearchParams({ start: since.toISOString(), end: until.toISOString(), limit: "100", project: "-1",
    query: `is:unresolved level:[error,fatal] firstSeen:>=${since.toISOString()}` });
  const issues = await sentryFetch(`/api/0/organizations/${org}/issues/?${params}`);
  if (!Array.isArray(issues)) throw new Error("Sentry: errores nuevos desconocidos.");
  const map = parseProjectMap(process.env.SENTRY_PROJECTS);
  const groups = new Map<string, ErrorCount>();
  for (const issue of issues) {
    const slug = String((issue.project as { slug?: string } | undefined)?.slug ?? "");
    if (!slug) continue;
    const owner = ownerOf({ key: slug, name: slug }, projects, map, "sentry");
    const group = groups.get(owner.id) ?? { source: "sentry" as const, projectId: owner.id, projectName: owner.name, count: 0, fresh: true };
    group.count++;
    group.atLeast = issues.length >= 100;
    groups.set(owner.id, group);
  }
  return [...groups.values()];
}

export async function getSentryEvent(issueId: string) {
  if (!/^\d+$/.test(issueId))
    throw new HttpError(400, "Issue de Sentry no válido.");
  if (!sentryConfigured())
    throw new HttpError(503, "Sentry no está configurado.");
  const org = encodeURIComponent(process.env.SENTRY_ORG!);
  return sentryFetch(
    `/api/0/organizations/${org}/issues/${issueId}/events/latest/`,
  );
}

async function sentryFetch(path: string, params: Record<string, string> = {}) {
  const base = process.env.SENTRY_URL || "https://sentry.io";
  const url = new URL(path, base);
  for (const [key, value] of Object.entries(params))
    url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.SENTRY_AUTH_TOKEN}` },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    let message = `Sentry no está disponible (${response.status}).`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") message = body.detail.slice(0, 300);
    } catch {}
    throw new Error(message);
  }
  return response.json();
}

export async function getSentryLogs(
  projects: Project[],
  projectId: string,
  period: Period,
  errorsOnly: boolean,
): Promise<LogResult> {
  const result: LogResult = {
    logs: [],
    issues: [],
    mode: "live",
    fetchedAt: new Date().toISOString(),
    truncated: false,
  };
  if (!sentryConfigured()) return result;
  const org = encodeURIComponent(process.env.SENTRY_ORG!);
  try {
    const sentryProjects: { id: string; slug: string }[] = await sentryFetch(
      `/api/0/organizations/${org}/projects/`,
    );
    const owners = selectOwners(
      sentryProjects.map((p) => ({ key: p.slug, name: p.slug })),
      projects,
      parseProjectMap(process.env.SENTRY_PROJECTS),
      "sentry",
      projectId,
    );
    if (!owners.length) return result;
    const params = new URLSearchParams({
      statsPeriod: `${period}d`,
      sort: "date",
      limit: "100",
      query: errorsOnly ? "is:unresolved level:[error,fatal]" : "is:unresolved",
    });
    const ids = new Map(sentryProjects.map((p) => [p.slug, String(p.id)]));
    for (const { external } of owners)
      params.append("project", ids.get(external.key)!);
    const url = `/api/0/organizations/${org}/issues/?${params}`;
    const issues: Record<string, unknown>[] = await sentryFetch(url);
    const bySlug = new Map(owners.map((o) => [o.external.key, o.owner]));
    result.logs = issues
      .map((issue) => {
        const slug =
          (issue.project as { slug?: string } | undefined)?.slug ?? "";
        const owner = bySlug.get(slug);
        return owner ? sentryLog(issue, owner) : null;
      })
      .filter((log): log is LogEntry => log !== null);
    result.truncated = issues.length >= 100;
  } catch (error) {
    result.issues.push({
      projectId: "Sentry",
      message:
        error instanceof Error ? error.message : "Issues no disponibles.",
    });
  }
  return result;
}
