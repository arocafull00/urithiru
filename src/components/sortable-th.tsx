"use client";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function SortableTh({
  label,
  sortLabel = label.toLowerCase(),
  active,
  ascending,
  defaultAscending = false,
  onSort,
  align = "left",
  className,
}: {
  label: string;
  sortLabel?: string;
  active: boolean;
  ascending: boolean;
  defaultAscending?: boolean;
  onSort: (ascending: boolean) => void;
  align?: "left" | "right";
  className?: string;
}) {
  const next = active ? !ascending : defaultAscending;
  const Icon = active ? (ascending ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th
      scope="col"
      className={cn("p-0", active && "text-foreground", className)}
      aria-sort={active ? (ascending ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        aria-label={`Ordenar por ${sortLabel} en orden ${next ? "ascendente" : "descendente"}`}
        onClick={() => onSort(next)}
        className={cn(
          "flex w-full items-center gap-1.5 px-4 py-2.5 hover:text-foreground focus-visible:-outline-offset-2",
          align === "right" && "flex-row-reverse",
        )}
      >
        {label}
        <Icon size={13} aria-hidden="true" className={cn(!active && "opacity-50")} />
      </button>
    </th>
  );
}
