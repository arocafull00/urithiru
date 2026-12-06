"use client";
import { useState } from "react";
import { formatNumber } from "@/lib/format";
import type { Breakdown } from "@/lib/types";
import { ShareBar } from "./notice";
import { Skeleton } from "./ui/skeleton";

const TOP = 8;

export function BreakdownList({
  title,
  rows,
  unit = "Páginas vistas",
  name = (label) => label,
}: {
  title: string;
  rows: Breakdown[] | undefined;
  unit?: string;
  name?: (label: string) => string;
}) {
  const [all, setAll] = useState(false);
  const sorted = rows && [...rows].sort((a, b) => b.pageviews - a.pageviews);
  const total = (rows ?? []).reduce((sum, row) => sum + row.pageviews, 0);
  return (
    <section className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 border-b pb-2">
        <h3>{title}</h3>
        <span className="text-xs text-muted-foreground">{unit}</span>
      </div>
      {!sorted ? (
        <Skeleton className="mt-3 h-40 w-full" />
      ) : sorted.length ? (
        <>
          <ol className="m-0 list-none p-0">
            {(all ? sorted : sorted.slice(0, TOP)).map((row, index) => {
              const text = name(row.label) || "Sin especificar";
              return (
                <li key={`${row.label}:${index}`} className="py-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="truncate" title={text}>
                      {text}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatNumber(row.pageviews)}
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ShareBar value={row.pageviews} total={total} />
                  </div>
                </li>
              );
            })}
          </ol>
          {sorted.length > TOP && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(!all)}
              className="link mt-1 text-sm"
            >
              {all ? "Ver menos" : `Ver los ${sorted.length}`}
            </button>
          )}
        </>
      ) : (
        <p className="py-6 text-muted-foreground">Sin datos en este periodo.</p>
      )}
    </section>
  );
}
