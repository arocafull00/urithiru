"use client";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNumber } from "@/lib/format";
import type { TrafficPoint } from "@/lib/types";

const SERIES = [
  { key: "pageviews", label: "Páginas vistas", color: "var(--chart-1)" },
  { key: "visitors", label: "Visitantes", color: "var(--chart-2)" },
] as const;
const TIME_ZONE = "Europe/Madrid";
const compact = new Intl.NumberFormat("es-ES", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function Key({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-0.5 w-3 shrink-0 rounded-full"
      style={{ background: color }}
    />
  );
}

function Readout({
  active,
  label,
  payload,
  format,
}: {
  active?: boolean;
  label?: string | number;
  payload?: readonly { dataKey?: unknown; value?: unknown }[];
  format: (value: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-sm">
      <p className="mb-1.5 text-muted-foreground">{format(String(label))}</p>
      {SERIES.map((series) => {
        const item = payload.find((entry) => entry.dataKey === series.key);
        return (
          <p key={series.key} className="flex items-center gap-2 py-0.5">
            <Key color={series.color} />
            <strong className="font-semibold tabular-nums">
              {formatNumber(Number(item?.value ?? 0))}
            </strong>
            <span className="text-muted-foreground">{series.label}</span>
          </p>
        );
      })}
    </div>
  );
}

export default function TrafficChart({
  data,
  hourly,
}: {
  data: TrafficPoint[];
  hourly: boolean;
}) {
  if (!data.some((point) => point.pageviews > 0))
    return (
      <p className="flex h-64 items-center justify-center text-muted-foreground">
        Sin tráfico en este periodo.
      </p>
    );
  const tick = (value: string) =>
    new Intl.DateTimeFormat("es-ES", {
      timeZone: TIME_ZONE,
      ...(hourly
        ? { hour: "2-digit", minute: "2-digit" }
        : { day: "numeric", month: "short" }),
    }).format(new Date(value));
  const full = (value: string) =>
    new Intl.DateTimeFormat("es-ES", {
      timeZone: TIME_ZONE,
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(hourly ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(new Date(value));
  const large = data.some((point) => point.pageviews >= 10000);
  return (
    <figure className="relative m-0">
      <figcaption className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        {SERIES.map((series) => (
          <span key={series.key} className="flex items-center gap-2">
            <Key color={series.color} />
            {series.label}
          </span>
        ))}
      </figcaption>
      <div className="h-64 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ left: 0, right: 20, top: 8, bottom: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="timestamp"
              tickFormatter={tick}
              axisLine={false}
              tickLine={false}
              minTickGap={40}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              dy={8}
            />
            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              width={44}
              tickFormatter={(value: number) =>
                large ? compact.format(value) : formatNumber(value)
              }
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ stroke: "var(--input)", strokeWidth: 1 }}
              isAnimationActive={false}
              content={(props) => (
                <Readout
                  active={props.active}
                  label={props.label}
                  payload={props.payload}
                  format={full}
                />
              )}
            />
            {SERIES.map((series) => (
              <Area
                key={series.key}
                type="linear"
                dataKey={series.key}
                name={series.label}
                stroke={series.color}
                fill={series.color}
                fillOpacity={0.1}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                dot={false}
                activeDot={{
                  r: 4,
                  stroke: "var(--background)",
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only">
        <table>
          <caption>Tráfico por {hourly ? "hora" : "día"}</caption>
          <thead>
            <tr>
              <th scope="col">{hourly ? "Hora" : "Día"}</th>
              {SERIES.map((series) => (
                <th key={series.key} scope="col">
                  {series.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((point) => (
              <tr key={point.timestamp}>
                <th scope="row">{full(point.timestamp)}</th>
                {SERIES.map((series) => (
                  <td key={series.key}>{formatNumber(point[series.key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
