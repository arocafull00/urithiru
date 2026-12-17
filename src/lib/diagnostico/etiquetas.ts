import type { Area, Decision, Evidence, Group, Level } from "./schemas";
import type { TimeWarning } from "./impacto";

export const AREA_LABELS: Record<Area, string> = {
  captacion: "Captación",
  atencion: "Atención",
  conversion: "Conversión",
  servicio: "Prestación del servicio",
  administracion: "Administración",
  fidelizacion: "Fidelización",
  equipo: "Dirección y equipo",
};

export const EVIDENCE_LABELS: Record<Evidence, string> = {
  estimate: "Lo estima el cliente",
  sample: "Lo vimos en una muestra",
  record: "Lo acredita un registro",
};

export const GROUP_LABELS: Record<Group, string> = {
  act: "Actuar",
  measure: "Medir primero",
  postpone: "Posponer",
};

export const DECISION_LABELS: Record<Decision, string> = {
  measure: "Medir",
  sample: "Probar con una muestra",
  proposal: "Preparar presupuesto",
  none: "Sin proyecto",
};

export const LEVEL_LABELS: Record<Level, string> = {
  basic: "Básico",
  professional: "Profesional",
  premium: "Premium",
};

export const WARNING_LABELS: Record<TimeWarning, string> = {
  missing_volume: "Falta el volumen",
  missing_active_period: "Faltan las semanas o días activos al año",
  missing_current_minutes: "Faltan los minutos actuales",
  missing_future_minutes: "Faltan los minutos tras el cambio",
  worse_process: "Con estos datos el proceso empeora",
};
