"use client";
import { useState } from "react";
import Link from "next/link";
import { useSWRConfig } from "swr";
import { useSession } from "@/hooks/use-dashboard-data";
import { formatTime } from "@/lib/format";
import type { Period } from "@/lib/types";
import { useDashboard } from "@/stores/dashboard";
import { SegmentedControl } from "./segmented-control";
import { Button } from "./ui/button";

const PERIODS = [
  [1, "24 horas"],
  [7, "7 días"],
  [30, "30 días"],
] as const;

export function PeriodSwitch() {
  const period = useDashboard((state) => state.period);
  return (
    <SegmentedControl<Period>
      label="Periodo"
      value={period}
      options={PERIODS}
      onChange={(value) => useDashboard.getState().patch({ period: value })}
    />
  );
}

export function RefreshButton({ updatedAt }: { updatedAt?: string }) {
  const session = useSession();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-3">
      {updatedAt && (
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          Actualizado a las {formatTime(updatedAt)}
        </span>
      )}
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await mutate(
              (key) =>
                Array.isArray(key) &&
                key[1] === session.userId &&
                key[0] !== "/api/session",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Actualizando…" : "Actualizar"}
      </Button>
    </div>
  );
}

export function PageHeader({
  title,
  parent,
  meta,
  children,
}: {
  title: string;
  parent?: { href: string; label: string };
  meta?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {parent && (
          <nav aria-label="Migas de pan" className="mb-1 text-sm">
            <Link
              href={parent.href}
              className="text-muted-foreground hover:text-foreground"
            >
              {parent.label}
            </Link>
            <span aria-hidden="true" className="px-1.5 text-muted-foreground">
              /
            </span>
          </nav>
        )}
        <h1 className="wrap-anywhere">{title}</h1>
        {meta && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {meta}
          </div>
        )}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-3">{children}</div>
      )}
    </header>
  );
}
