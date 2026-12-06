import "server-only";
import { getLiveLogs, listProjects } from "./vercel";
import { historyLogs } from "./db";
import { getSentryLogs } from "./sentry";
import { getSupabaseLogs } from "./supabase";
import { isError, mergeResults } from "./sources";
import { dateRange } from "./analytics";
import type { Period } from "./types";

export async function getLogs(teamId: string, projectId: string, period: Period, errorsOnly: boolean) {
  const allProjects = await listProjects(teamId);
  const projects = allProjects.filter((p) => !projectId || p.id === projectId);
  const vercel = async () => {
    if (process.env.DATABASE_URL && process.env.VERCEL_DRAIN_SECRET)
      return historyLogs(projects, dateRange(period).since, errorsOnly);
    const live = await getLiveLogs(projects, teamId);
    if (errorsOnly) live.logs = live.logs.filter(isError);
    return live;
  };
  const [base, sentry, supabase] = await Promise.all([
    vercel(),
    getSentryLogs(allProjects, projectId, period, errorsOnly),
    getSupabaseLogs(allProjects, projectId, period, errorsOnly),
  ]);
  const result = mergeResults(base, [sentry, supabase]);
  if (errorsOnly) result.logs = result.logs.filter(isError);
  return result;
}
