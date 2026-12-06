const SAME = ["users", "activity", "transcriber", "leads", "effects", "settings"];

export function legacyRoute(view: string, project: string) {
  const id = project ? encodeURIComponent(project) : "";
  if (view === "logs") return `/logs?level=all${id ? `&project=${id}` : ""}`;
  if (view === "errors") return `/logs${id ? `?project=${id}` : ""}`;
  if (SAME.includes(view)) return `/${view}`;
  if (id) return `/projects/${id}`;
  if (view === "projects") return "/projects";
  return view ? "/" : null;
}

export const logsUrl = (
  team: string,
  period: number,
  projectId: string,
  errorsOnly: boolean,
) =>
  `/api/logs?team=${encodeURIComponent(team)}&period=${period}&project=${encodeURIComponent(projectId)}&errors=${errorsOnly ? 1 : 0}`;

export const usageUrl = (team: string) =>
  `/api/usage?team=${encodeURIComponent(team)}`;
