import type { Metrics, Project, TrafficPoint } from "./types";

export function mergeSeries(projects: Project[]): TrafficPoint[] {
  const points = new Map<string, TrafficPoint>();
  for (const project of projects)
    for (const point of project.analytics?.series ?? []) {
      const sum = points.get(point.timestamp);
      points.set(point.timestamp, {
        timestamp: point.timestamp,
        pageviews: (sum?.pageviews ?? 0) + point.pageviews,
        visitors: (sum?.visitors ?? 0) + point.visitors,
      });
    }
  return [...points.values()].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp),
  );
}

export function totals(projects: Project[]): {
  current: Metrics;
  comparable: Metrics;
  previous: Metrics | null;
  measured: number;
} {
  const measured = projects.filter((project) => project.analytics);
  const compared = measured.filter((project) => project.analytics?.previous);
  const sum = (
    pick: (project: Project) => Metrics | null | undefined,
    list = measured,
  ) =>
    list.reduce(
      (total, project) => ({
        pageviews: total.pageviews + (pick(project)?.pageviews ?? 0),
        visitors: total.visitors + (pick(project)?.visitors ?? 0),
      }),
      { pageviews: 0, visitors: 0 },
    );
  return {
    current: sum((project) => project.analytics),
    comparable: sum((project) => project.analytics, compared),
    previous: compared.length
      ? sum((project) => project.analytics?.previous, compared)
      : null,
    measured: measured.length,
  };
}
