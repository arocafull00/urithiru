import type { Project } from "./types";

export type Tone = "danger" | "warn" | "ok" | "muted";

const DEPLOYMENT: Record<string, string> = {
  BUILDING: "Desplegando",
  INITIALIZING: "Desplegando",
  QUEUED: "Despliegue en cola",
  CANCELED: "Despliegue cancelado",
  NONE: "Sin despliegue",
};

export function projectStatus(
  project: Project,
): { label: string; tone: Tone; detail?: string } | null {
  if (project.deploymentState === "ERROR")
    return { label: "Despliegue fallido", tone: "danger" };
  if (project.analyticsError)
    return {
      label: project.analytics
        ? "Analytics sin actualizar"
        : "Analytics no disponible",
      tone: "warn",
      detail: project.analyticsError,
    };
  if (project.deploymentState !== "READY")
    return {
      label: DEPLOYMENT[project.deploymentState] ?? project.deploymentState,
      tone: "muted",
    };
  return null;
}
