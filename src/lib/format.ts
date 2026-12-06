import type { Period } from "./types";

const TIME_ZONE = "Europe/Madrid";

export const formatNumber = (value: number | null | undefined) =>
  value == null ? "—" : value.toLocaleString("es-ES");

export const formatDateTime = (value: string | number | Date) =>
  new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TIME_ZONE,
  }).format(new Date(value));

export const formatTime = (value: string | number | Date) =>
  new Intl.DateTimeFormat("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(new Date(value));

export const periodLabel = (period: Period | number) =>
  period === 1 ? "24 horas" : `${period} días`;

export const lastPeriod = (period: Period | number) =>
  period === 1 ? "las últimas 24 horas" : `los últimos ${period} días`;

export function change(current: number, previous: number | null | undefined) {
  if (previous == null) return null;
  if (!previous) return current ? Infinity : 0;
  return ((current - previous) / previous) * 100;
}

export function formatChange(value: number) {
  if (value === Infinity) return "Nuevo";
  const rounded = Math.round(value);
  if (!rounded) return "0 %";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded).toLocaleString("es-ES")} %`;
}
