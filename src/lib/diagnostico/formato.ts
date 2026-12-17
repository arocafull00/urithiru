const euros = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
  useGrouping: "always",
});

const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1, useGrouping: "always" });

export function formatDuration(minutes: number): string {
  const total = Math.round(Math.abs(minutes));
  const sign = minutes < 0 && total > 0 ? "−" : "";
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${sign}${rest} min`;
  return rest === 0 ? `${sign}${hours} h` : `${sign}${hours} h ${rest} min`;
}

export function formatEuros(cents: number): string {
  return euros.format(cents / 100);
}

export function formatMonths(months: number): string {
  const value = decimal.format(months);
  return value === "1" ? "1 mes" : `${value} meses`;
}
