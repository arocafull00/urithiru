"use client";
import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { useSession } from "@/hooks/use-dashboard-data";
import { REQUESTS_PAGE_SIZE, type ContactRequest, type ContactRequests, type RequestFilter, type RequestStatus } from "@/lib/contact-requests";
import { fetcher } from "@/lib/fetcher";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Notice } from "./notice";
import { PageHeader, RefreshButton } from "./page-header";
import { SegmentedControl } from "./segmented-control";
import { TablePagination } from "./table-pagination";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Skeleton } from "./ui/skeleton";

const FILTERS = [
  ["pending", "Pendientes"],
  ["handled", "Atendidas"],
  ["all", "Todas"],
] as const;

async function updateStatus(id: string, status: RequestStatus) {
  const res = await fetch(`/api/contact-requests/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) window.dispatchEvent(new Event("centralita-session-expired"));
  if (res.status === 403) window.dispatchEvent(new CustomEvent("centralita-access-denied", { detail: body.error }));
  if (!res.ok) throw new Error(body.error ?? "No se pudo actualizar la solicitud.");
}

function RequestItem({ request, onChange }: { request: ContactRequest; onChange: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const pending = request.status === "pending";
  async function toggle() {
    setBusy(true);
    try {
      await updateStatus(request.id, pending ? "handled" : "pending");
      await onChange();
      toast.success(pending ? "Marcada como atendida." : "Marcada como pendiente.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar la solicitud.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <li>
      <details className="group">
        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <span className="min-w-0">
            <span className="block truncate font-medium">{request.name}</span>
            <span className="block truncate text-sm text-muted-foreground">{request.company || request.email}</span>
          </span>
          <span className={cn("text-xs font-medium", pending ? "text-warn" : "text-muted-foreground")}>{pending ? "Pendiente" : "Atendida"}</span>
          <time dateTime={request.created_at} className="col-span-2 text-xs whitespace-nowrap text-muted-foreground sm:col-span-1">
            {formatDateTime(request.created_at)}
          </time>
        </summary>
        <div className="space-y-4 border-t px-4 py-4">
          <dl className="m-0 grid gap-3 text-sm sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">Email</dt>
              <dd className="m-0 mt-0.5 break-all"><a className="link" href={`mailto:${request.email}`}>{request.email}</a></dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Teléfono</dt>
              <dd className="m-0 mt-0.5">{request.phone ? <a className="link" href={`tel:${request.phone.replace(/\s+/g, "")}`}>{request.phone}</a> : "No indicado"}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">Origen</dt>
              <dd className="m-0 mt-0.5 break-all">{request.source_host}{request.source_path}</dd>
            </div>
          </dl>
          <p className="max-w-[70ch] text-sm whitespace-pre-wrap wrap-anywhere">{request.message}</p>
          <Button variant="outline" size="sm" disabled={busy} onClick={toggle}>
            {pending ? "Marcar como atendida" : "Marcar como pendiente"}
          </Button>
        </div>
      </details>
    </li>
  );
}

export default function Solicitudes() {
  const session = useSession();
  const [status, setStatus] = useState<RequestFilter>("pending");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const url = `/api/contact-requests?${new URLSearchParams({ status, q, page: String(page) })}`;
  const { data, error, isValidating, mutate } = useSWR<ContactRequests>([url, session.userId], fetcher, { keepPreviousData: true });
  const filtered = Boolean(q) || status !== "all";

  return (
    <>
      <PageHeader title="Solicitudes">
        <RefreshButton />
      </PageHeader>

      {data && (
        <dl className="m-0 mb-8 grid grid-cols-3 gap-x-6 border-y py-5 sm:max-w-xl">
          {([["Recibidas", data.summary.total], ["Pendientes", data.summary.pending], ["Atendidas", data.summary.total - data.summary.pending]] as const).map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="m-0 mt-1 text-[28px] leading-9 font-semibold tracking-tight tabular-nums">{formatNumber(value)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl label="Estado" value={status} options={FILTERS} onChange={(value) => { setStatus(value); setPage(1); }} />
        <form role="search" className="w-full sm:w-72" onSubmit={(event) => { event.preventDefault(); setQ(text.trim()); setPage(1); }}>
          <Input type="search" aria-label="Buscar por nombre, empresa o email" placeholder="Nombre, empresa o email" maxLength={120} value={text}
            onChange={(event) => { setText(event.target.value); if (!event.target.value) { setQ(""); setPage(1); } }} />
        </form>
      </div>

      {error && <Notice error className="mb-4">{error.message}{data ? " Se conserva la última lectura." : ""}</Notice>}
      {!data && !error && <Skeleton className="h-64 w-full" />}
      {data && (data.requests.length === 0 ? (
        <p className="py-10 text-muted-foreground">
          {filtered ? "No hay solicitudes con estos filtros." : "Todavía no hay solicitudes. Los mensajes del formulario de la web aparecerán aquí."}
        </p>
      ) : (
        <div className="panel">
          <ul className={cn("divide-y", isValidating && "opacity-70")}>
            {data.requests.map((request) => <RequestItem key={request.id} request={request} onChange={() => mutate()} />)}
          </ul>
          <TablePagination label="solicitudes" page={data.page - 1} total={data.total} pageSize={REQUESTS_PAGE_SIZE} disabled={isValidating}
            onPageChange={(next) => setPage(next + 1)} />
        </div>
      ))}
    </>
  );
}
