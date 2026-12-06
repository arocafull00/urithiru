"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TABLE_PAGE_SIZE } from "@/lib/pagination";
import { formatNumber } from "@/lib/format";
import { Button } from "./ui/button";

export function usePagination<T>(
  rows: readonly T[],
  resetKey = "",
  pageSize = TABLE_PAGE_SIZE,
) {
  const [state, setState] = useState({ page: 0, resetKey });
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page =
    state.resetKey === resetKey ? Math.min(state.page, pages - 1) : 0;
  return {
    page,
    rows: rows.slice(page * pageSize, (page + 1) * pageSize),
    setPage: (next: number) => setState({ page: next, resetKey }),
  };
}

export function TablePagination({
  page,
  total,
  onPageChange,
  label,
  disabled = false,
  summary,
  pageSize = TABLE_PAGE_SIZE,
}: {
  page: number;
  total: number | undefined;
  onPageChange: (page: number) => void;
  label: string;
  disabled?: boolean;
  summary?: string;
  pageSize?: number;
}) {
  if (total !== undefined && total <= pageSize && !summary) return null;
  const pages = Math.max(1, Math.ceil((total ?? 0) / pageSize));
  const start = total ? page * pageSize + 1 : 0;
  const end = Math.min((page + 1) * pageSize, total ?? 0);
  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground"
      aria-label={`Paginación de ${label}`}
    >
      <span role="status">
        {summary ??
          (total === undefined
            ? "Pendiente de consulta"
            : `${start}–${end} de ${formatNumber(total)}`)}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="xs"
            aria-label={`Página anterior de ${label}`}
            disabled={page === 0 || disabled}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft aria-hidden="true" />
            Anterior
          </Button>
          <span
            className="whitespace-nowrap tabular-nums"
            aria-live="polite"
            aria-atomic="true"
          >
            {page + 1} / {pages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            aria-label={`Página siguiente de ${label}`}
            disabled={total === undefined || page + 1 >= pages || disabled}
            onClick={() => onPageChange(page + 1)}
          >
            Siguiente
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      )}
    </nav>
  );
}
