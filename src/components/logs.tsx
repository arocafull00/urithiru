"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { ArrowUpRight } from "lucide-react";
import { useDashboardData, useSession, useTeam } from "@/hooks/use-dashboard-data";
import { formatTime } from "@/lib/format";
import type { Tone } from "@/lib/project-status";
import { logsUrl } from "@/lib/routes";
import type { LogEntry, LogProvider, LogResult, Project } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDashboard } from "@/stores/dashboard";
import { CopyLogButton } from "./copy-log-button";
import { Notice } from "./notice";
import { ConnectionEmpty } from "./overview";
import { PageHeader, PeriodSwitch, RefreshButton } from "./page-header";
import { SearchInput } from "./projects";
import { SegmentedControl } from "./segmented-control";
import { Status } from "./status";
import { TablePagination, usePagination } from "./table-pagination";
import { WhatsAppAlertsNotice } from "./whatsapp-alerts";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Skeleton } from "./ui/skeleton";

const PAGE_SIZE = 50;
const PROVIDERS: Record<LogProvider, string> = {
  vercel: "Vercel",
  sentry: "Sentry",
  supabase: "Supabase",
};
const LEVELS: Record<string, string> = {
  fatal: "Crítico",
  error: "Error",
  warning: "Aviso",
  info: "Info",
  debug: "Depuración",
};
const MODES = [
  ["errors", "Errores"],
  ["all", "Todos"],
] as const;

const tone = (log: LogEntry): Tone =>
  ["error", "fatal"].includes(log.level) || (log.statusCode ?? 0) >= 500
    ? "danger"
    : log.level === "warning"
      ? "warn"
      : "muted";

const logTime = (timestamp: number, withDate: boolean) =>
  new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    ...(withDate ? { day: "2-digit", month: "2-digit" } : {}),
  }).format(new Date(timestamp));

export function LogsPage() {
  const params = useSearchParams();
  const router = useRouter();
  const { data, session } = useDashboardData();
  const project = params.get("project") ?? "";
  const all = params.get("level") === "all";
  const update = (next: { project?: string; all?: boolean }) => {
    const query = new URLSearchParams();
    if (next.all ?? all) query.set("level", "all");
    if (next.project ?? project) query.set("project", next.project ?? project);
    router.replace(`/logs${query.size ? `?${query}` : ""}`, { scroll: false });
  };
  return (
    <>
      <PageHeader title="Logs">
        {session.vercel && (
          <>
            <PeriodSwitch />
            <RefreshButton />
          </>
        )}
      </PageHeader>
      <WhatsAppAlertsNotice />
      {session.vercel ? (
        <LogsView
          projects={data?.projects ?? []}
          projectId={project}
          all={all}
          onProjectChange={(id) => update({ project: id })}
          onAllChange={(value) => update({ all: value })}
        />
      ) : (
        <ConnectionEmpty />
      )}
    </>
  );
}

export function LogsView({
  projects,
  projectId,
  all,
  onProjectChange,
  onAllChange,
}: {
  projects: Project[];
  projectId: string;
  all: boolean;
  onProjectChange?: (id: string) => void;
  onAllChange: (all: boolean) => void;
}) {
  const session = useSession();
  const team = useTeam();
  const period = useDashboard((state) => state.period);
  const [level, setLevel] = useState("all");
  const [provider, setProvider] = useState<"all" | LogProvider>("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const multiSource = session.sentry || session.supabase;
  const { data, error, isValidating, mutate } = useSWR<LogResult>([
    logsUrl(team, period, projectId, !all),
    session.userId,
  ]);
  const term = search.trim().toLowerCase();
  const logs = (data?.logs ?? []).filter(
    (log) =>
      (!all || level === "all" || log.level === level) &&
      (provider === "all" || (log.provider ?? "vercel") === provider) &&
      `${log.projectName} ${log.message} ${log.path} ${log.statusCode ?? ""}`
        .toLowerCase()
        .includes(term),
  );
  const pagination = usePagination(
    logs,
    JSON.stringify([team, projectId, period, all, term, level, provider]),
    PAGE_SIZE,
  );
  const filtered = term || provider !== "all" || (all && level !== "all");
  return (
    <div>
      {!session.drains && onProjectChange && (
        <Notice
          action={
            <Link href="/settings" className="link shrink-0 text-sm">
              Activar el histórico
            </Link>
          }
        >
          Lectura en vivo: solo cubre los despliegues actuales.
        </Notice>
      )}
      {error && (
        <Notice
          error
          action={
            <Button variant="outline" size="xs" onClick={() => mutate()}>
              Reintentar
            </Button>
          }
        >
          {error.message}
        </Notice>
      )}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <SegmentedControl
          label="Nivel"
          value={all ? "all" : "errors"}
          options={MODES}
          onChange={(value) => onAllChange(value === "all")}
        />
        {onProjectChange && (
          <Select
            value={projectId || "all"}
            onValueChange={(value) => onProjectChange(value === "all" ? "" : value)}
          >
            <SelectTrigger aria-label="Proyecto" className="max-w-56">
              <SelectValue placeholder="Todos los proyectos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los proyectos</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {all && (
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger aria-label="Nivel de log">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los niveles</SelectItem>
              {Object.entries(LEVELS).map(([id, name]) => (
                <SelectItem key={id} value={id}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {multiSource && (
          <Select
            value={provider}
            onValueChange={(value) => setProvider(value as typeof provider)}
          >
            <SelectTrigger aria-label="Fuente">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las fuentes</SelectItem>
              <SelectItem value="vercel">Vercel</SelectItem>
              {session.sentry && <SelectItem value="sentry">Sentry</SelectItem>}
              {session.supabase && (
                <SelectItem value="supabase">Supabase</SelectItem>
              )}
            </SelectContent>
          </Select>
        )}
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Buscar en los logs"
          placeholder="Buscar mensaje, ruta o código"
          className="sm:ml-auto sm:w-72"
        />
      </div>
      {!data && !error ? (
        <div className="space-y-2 border-t pt-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
      ) : logs.length ? (
        <ul className="m-0 list-none divide-y border-y p-0">
          {pagination.rows.map((log) => {
            const id = `${log.projectId}:${log.id}`;
            const open = expanded === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setExpanded(open ? null : id)}
                  className="grid w-full grid-cols-[5.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 px-1 py-2 text-left hover:bg-muted sm:grid-cols-[6.5rem_5.5rem_minmax(0,1fr)_auto] sm:px-2"
                >
                  <time
                    dateTime={new Date(log.timestamp).toISOString()}
                    className="hidden text-xs whitespace-nowrap text-muted-foreground tabular-nums sm:block"
                  >
                    {logTime(log.timestamp, period > 1)}
                  </time>
                  <Status tone={tone(log)}>
                    {LEVELS[log.level] ?? log.level}
                  </Status>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block",
                        open ? "break-words whitespace-pre-wrap" : "truncate",
                      )}
                    >
                      {log.message || log.path || "Petición sin mensaje"}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      <span className="sm:hidden">
                        {logTime(log.timestamp, period > 1)} ·{" "}
                      </span>
                      {[
                        !onProjectChange || projectId ? null : log.projectName,
                        multiSource && PROVIDERS[log.provider ?? "vercel"],
                        log.path && log.message ? log.path : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || log.projectName}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "text-xs tabular-nums",
                      (log.statusCode ?? 0) >= 500
                        ? "font-medium text-danger"
                        : "text-muted-foreground",
                    )}
                  >
                    {log.statusCode ?? (log.count ? `×${log.count}` : "")}
                  </span>
                </button>
                {open && (
                  <div className="space-y-3 px-1 pb-3 sm:px-2">
                    <p className="text-xs break-words text-muted-foreground">
                      {[
                        log.projectName,
                        log.statusCode && `HTTP ${log.statusCode}`,
                        log.source,
                        log.count && `${log.count} eventos`,
                        log.deploymentId,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <div className="flex flex-wrap items-center gap-4">
                      <CopyLogButton log={log} />
                      {log.url && (
                        <a
                          className="link text-sm"
                          href={log.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Abrir en {PROVIDERS[log.provider ?? "vercel"]}
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        data && (
          <div className="border-y py-12 text-center">
            <h3>
              {filtered
                ? "Ningún log coincide con estos filtros"
                : all
                  ? "No se han recibido logs"
                  : "No se han recibido errores"}
            </h3>
            {data.mode !== "history" && !filtered && (
              <p className="mx-auto mt-1 max-w-md text-muted-foreground">
                La lectura en vivo cubre una ventana breve; no confirma la
                ausencia de errores anteriores.
              </p>
            )}
          </div>
        )
      )}
      {data && (
        <TablePagination
          label={all ? "logs" : "errores"}
          page={pagination.page}
          total={logs.length}
          pageSize={PAGE_SIZE}
          onPageChange={pagination.setPage}
        />
      )}
      {data && (
        <p className="mt-3 text-xs text-muted-foreground" role="status">
          {isValidating
            ? "Consultando…"
            : `${data.mode === "history" ? "Histórico de Neon" : "Lectura en vivo"} · ${formatTime(data.fetchedAt)}`}
          {data.truncated &&
            " · La consulta alcanzó su límite de eventos: filtra por proyecto para reducir el volumen."}
        </p>
      )}
      {data?.issues.length ? (
        <details className="mt-3 text-sm">
          <summary className="w-fit text-warn">
            {data.issues.length}{" "}
            {data.issues.length === 1 ? "aviso" : "avisos"} de lectura parcial
          </summary>
          <ul className="mt-2 space-y-1 pl-5 text-muted-foreground">
            {data.issues.map((issue, index) => (
              <li key={index}>
                <span className="font-medium text-foreground">
                  {projects.find((p) => p.id === issue.projectId)?.name ??
                    issue.projectId}
                  :
                </span>{" "}
                {issue.message}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
