"use client";

import { X } from "lucide-react";
import { useCachedSWR } from "@/hooks/use-cached-swr";
import { ACQUISITION_CHANNELS } from "@/lib/acquisition";
import { formatNumber, lastPeriod } from "@/lib/format";
import type { SignupSummary } from "@/lib/types";
import { Notice } from "./notice";
import { SignupChannelRow } from "./signup-channel-row";
import { Skeleton } from "./ui/skeleton";
import { Button } from "./ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";

const channels = [
  ...ACQUISITION_CHANNELS,
  { id: null, label: "Sin origen registrado" },
];

export function SignupSummaryTable({ projectId, team, period, userId }: {
  projectId: string;
  team: string;
  period: number;
  userId: string;
}) {
  const { data, error } = useCachedSWR<SignupSummary>(
    `/api/signup-acquisition?${new URLSearchParams({ project: projectId, team, period: String(period) })}`,
    userId,
  );
  const total = data?.rows.reduce((sum, row) => sum + row.signups, 0);
  return (
    <>
      {error && <Notice error>{error.message}{data ? " Se conserva la última lectura." : ""}</Notice>}
      {!data && !error && <Skeleton className="h-56 w-full" />}
      {data && (
        <div className="overflow-x-auto">
          <table className="min-w-[560px]">
            <caption className="sr-only">Altas de cuentas por origen</caption>
            <thead>
              <tr>
                <th scope="col">Origen del alta</th>
                <th scope="col" className="text-right">Total</th>
                <th scope="col" className="text-right">Web</th>
                <th scope="col" className="text-right">Android · Google Play</th>
                <th scope="col" className="text-right">Desde landing</th>
              </tr>
            </thead>
            <tbody>
              {channels.map((channel) => <SignupChannelRow key={channel.id ?? "unknown"} channel={channel.id} label={channel.id === "web" ? "Web / directo" : channel.label} rows={data.rows} />)}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="border-t border-b-0 px-4 py-3 text-left text-sm font-semibold text-foreground">Total</th>
                <td className="border-t border-b-0 text-right font-semibold">{formatNumber(total)}</td>
                <td className="border-t border-b-0" colSpan={3} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}

export function SignupSummaryPanel({ projectId, team, period, userId }: {
  projectId: string;
  team: string;
  period: number;
  userId: string;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          Altas por origen
        </Button>
      </SheetTrigger>
      <SheetContent side="right" showCloseButton={false} className="signup-summary-drawer w-full gap-0 overflow-hidden sm:max-w-3xl">
        <SheetHeader className="shrink-0 border-b pr-12">
          <SheetTitle>Altas de cuentas por origen</SheetTitle>
          <SheetDescription>{period ? `En ${lastPeriod(period)}` : "Todas las fechas"}</SheetDescription>
        </SheetHeader>
        <SheetClose asChild>
          <Button type="button" variant="ghost" size="icon-sm" className="absolute top-3 right-3" aria-label="Cerrar altas por origen">
            <X aria-hidden="true" />
          </Button>
        </SheetClose>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          <SignupSummaryTable projectId={projectId} team={team} period={period} userId={userId} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
