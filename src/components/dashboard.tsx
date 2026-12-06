"use client";
import { memo, useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import useSWR, { SWRConfig, useSWRConfig } from "swr";
import { SignIn, UserButton, useClerk, useUser } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import {
  ArrowDownUp,
  ArrowUpRight,
  Captions,
  ChevronRight,
  Clapperboard,
  CircleAlert,
  ExternalLink,
  FolderKanban,
  GitCommitHorizontal,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Radar,
  Search,
  Settings2,
  Star,
  Sun,
  Terminal,
  Users as UsersIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CopyLogButton } from "@/components/copy-log-button";
import { AcquisitionOverview } from "@/components/acquisition-overview";
import { TablePagination, usePagination } from "@/components/table-pagination";
import { useDashboard, clearPrivateCache } from "@/stores/dashboard";
import type {
  Dashboard as DashboardData,
  Project,
  Session,
  Period,
  Section,
  Details,
  LogResult,
  LogProvider,
  TrafficPoint,
  Breakdown,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { TABLE_PAGE_SIZE } from "@/lib/pagination";
import { isPortfolioProject } from "@/lib/portfolio-project";
import { formatUsage, type UsageResult } from "@/lib/usage-limits";
import { isClinicProject } from "@/lib/clinic-contacts";

const TrafficChart = dynamic(() => import("./traffic-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});
const PortfolioVisitors = dynamic(() => import("./portfolio-visitors"), {
  loading: () => <Skeleton className="h-72 w-full" />,
});
const PortfolioFunnel = dynamic(() => import("./portfolio-funnel"), {
  loading: () => <Skeleton className="h-72 w-full" />,
});
const ClinicContacts = dynamic(() => import("./clinic-contacts"), {
  loading: () => <Skeleton className="h-40 w-full" />,
});
const Users = dynamic(() => import("./users"), {
  loading: () => <Skeleton className="h-72 w-full" />,
});
const ActivityView = dynamic(() => import("./activity"), {
  loading: () => <Skeleton className="h-72 w-full" />,
});
const Transcriber = dynamic(() => import("./transcriber"), {
  loading: () => <Skeleton className="h-40 w-full" />,
});
const Leads = dynamic(() => import("./leads"), {
  loading: () => <Skeleton className="h-40 w-full" />,
});
const Effects = dynamic(() => import("./effects"), {
  loading: () => <Skeleton className="h-72 w-full" />,
});
const formatNumber = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("es-ES");
const navigation = [
  { id: "overview", name: "Vista general", icon: LayoutDashboard, group: "" },
  { id: "projects", name: "Proyectos", icon: FolderKanban, group: "Proyectos" },
  { id: "users", name: "Usuarios", icon: UsersIcon, group: "Proyectos" },
  { id: "activity", name: "Actividad", icon: GitCommitHorizontal, group: "Proyectos" },
  { id: "logs", name: "Logs", icon: Terminal, group: "Monitorización" },
  { id: "errors", name: "Errores", icon: CircleAlert, group: "Monitorización" },
  { id: "transcriber", name: "Transcriptor", icon: Captions, group: "Herramientas" },
  { id: "leads", name: "Clientes", icon: Radar, group: "Herramientas" },
  { id: "effects", name: "Efectos", icon: Clapperboard, group: "Herramientas" },
  { id: "settings", name: "Configuración", icon: Settings2, group: "bottom" },
] as const;
const navGroups = ["", "Proyectos", "Monitorización", "Herramientas"].map((title) => ({
  title,
  items: navigation.filter((n) => n.group === title),
}));
const settingsNav = navigation.find((n) => n.group === "bottom")!;
class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
async function fetcher([url]: [string, string]) {
  const res = await fetch(url, { cache: "no-store" });
  const body = await res.json();
  if (!res.ok) {
    if (res.status === 401) {
      await clearPrivateCache();
      window.dispatchEvent(new Event("centralita-session-expired"));
    }
    if (res.status === 403) {
      window.dispatchEvent(
        new CustomEvent("centralita-access-denied", {
          detail: body.error ?? "Esta cuenta no tiene acceso.",
        }),
      );
    }
    throw new ApiError(
      res.status,
      body.error ?? "No se han podido cargar los datos.",
    );
  }
  return body;
}
function navigate(section: Section, project = "") {
  useDashboard.getState().patch({ section, project, search: "" });
  const params = new URLSearchParams({ view: section });
  if (project) params.set("project", project);
  history.replaceState(null, "", `/?${params}`);
}
function Brand() {
  return (
    <span className="brand">
      urithiru
    </span>
  );
}
function Notice({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <div
      role={error ? "alert" : "status"}
      className={cn("notice", error && "notice-error")}
    >
      <div>{children}</div>
    </div>
  );
}

export function DashboardApp({ configured }: { configured: boolean }) {
  if (!configured)
    return (
      <div className="auth-page">
        <Brand />
        <div className="auth-intro">
          <h1>Conecta Urithiru</h1>
          <p>Configura Clerk en el servidor para iniciar sesión.</p>
          <code>pnpm dlx clerk@latest init</code>
          <p>
            Consulta el README del proyecto para activar Vercel y el acceso de
            administrador.
          </p>
        </div>
      </div>
    );
  return (
    <SWRConfig
      value={{
        fetcher,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
        dedupingInterval: 15000,
        shouldRetryOnError: false,
      }}
    >
      <SessionGate />
    </SWRConfig>
  );
}
function SessionGate() {
  const { user, isLoaded } = useUser();
  const clerk = useClerk();
  const { mutate } = useSWRConfig();
  const session = useDashboard((s) => s.session);
  const [hydrated, setHydrated] = useState(false);
  const [denied, setDenied] = useState<string | null>(null);
  const { data, error, isValidating } = useSWR<Session>(
    hydrated && (user || session)
      ? ["/api/session", user?.id ?? session?.userId ?? "session"]
      : null,
    {
      refreshInterval: 300000,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      errorRetryCount: 1,
      shouldRetryOnError: (error) =>
        !(error instanceof ApiError && [401, 403].includes(error.status)),
    },
  );
  const clear = useCallback(async () => {
    await clearPrivateCache();
    await mutate(() => true, undefined, { revalidate: false });
  }, [mutate]);
  useEffect(() => {
    const expired = () => {
      void clear();
      void clerk.signOut({ redirectUrl: "/sign-in" });
    };
    const forbidden = (event: Event) => {
      setDenied(String((event as CustomEvent).detail));
      void clear();
    };
    window.addEventListener("centralita-session-expired", expired);
    window.addEventListener("centralita-access-denied", forbidden);
    return () => {
      window.removeEventListener("centralita-session-expired", expired);
      window.removeEventListener("centralita-access-denied", forbidden);
    };
  }, [clear, clerk]);
  useEffect(() => {
    void Promise.resolve(useDashboard.persist.rehydrate()).then(() => {
      const params = new URLSearchParams(location.search);
      const view = params.get("view");
      if (navigation.some((n) => n.id === view))
        useDashboard.getState().patch({
          section: view as Section,
          project: params.get("project") ?? "",
        });
      setHydrated(true);
    });
  }, []);
  useEffect(() => {
    if (data) {
      const previous = useDashboard.getState().session;
      if (previous && previous.userId !== data.userId) void clear();
      useDashboard.getState().patch({ session: data });
    }
  }, [data, clear]);
  useEffect(() => {
    if (!hydrated) return;
    if (
      (isLoaded && !user && session) ||
      (isLoaded && user && session && user.id !== session.userId) ||
      (error instanceof ApiError && [401, 403].includes(error.status))
    ) {
      void clear();
      if (error?.status === 401 && user)
        void clerk.signOut({ redirectUrl: "/sign-in" });
    }
  }, [isLoaded, user, hydrated, session, error, clear, clerk]);
  if (!hydrated) return <LoadingShell />;
  if (isLoaded && !user)
    return (
      <div className="auth-page">
        <Brand />
        <div className="auth-intro">
          <h1>
            Todos tus proyectos.
            <br />
            Un solo lugar.
          </h1>
        </div>
        <SignIn routing="hash" />
      </div>
    );
  if (denied || (error instanceof ApiError && error.status === 403))
    return (
      <div className="auth-page">
        <Brand />
        <div className="auth-intro">
          <h1>Acceso de administrador</h1>
          <Notice error>{denied ?? error.message}</Notice>
          <p>
            ID de tu cuenta: <code>{user?.id}</code>
          </p>
          <Button onClick={() => clerk.signOut({ redirectUrl: "/sign-in" })}>
            Cambiar de cuenta
          </Button>
        </div>
      </div>
    );
  const active = data ?? session;
  if (!active || (user && active.userId !== user.id))
    return (
      <div className="auth-page">
        <Brand />
        {error ? (
          <>
            <Notice error>{error.message}</Notice>
            <Button
              disabled={isValidating}
              onClick={() => mutate(["/api/session", user?.id ?? "session"])}
            >
              Reintentar
            </Button>
          </>
        ) : (
          <LoadingShell />
        )}
      </div>
    );
  return <Workspace session={active} sessionError={error?.message} />;
}
function LoadingShell() {
  return (
    <div className="loading-shell" aria-label="Cargando Urithiru">
      <Brand />
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

function NavButton({
  item,
  section,
  onNavigate,
}: {
  item: (typeof navigation)[number];
  section: Section;
  onNavigate?: () => void;
}) {
  return (
    <button
      aria-current={section === item.id ? "page" : undefined}
      onClick={() => {
        navigate(item.id);
        onNavigate?.();
      }}
      className={cn("nav-link", section === item.id && "active")}
    >
      <item.icon size={17} />
      {item.name}
    </button>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const section = useDashboard((s) => s.section);
  const clerk = useClerk();
  const { mutate } = useSWRConfig();
  return (
    <div className="sidebar-inner">
      <Brand />
      <nav aria-label="Navegación principal">
        {navGroups.map((group) => (
          <div key={group.title} className="nav-group">
            {group.title && <p className="nav-group-title">{group.title}</p>}
            {group.items.map((item) => (
              <NavButton key={item.id} item={item} section={section} onNavigate={onNavigate} />
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <NavButton item={settingsNav} section={section} onNavigate={onNavigate} />
        <button
          className="nav-link"
          onClick={async () => {
            await clearPrivateCache();
            await mutate(() => true, undefined, { revalidate: false });
            await clerk.signOut({ redirectUrl: "/sign-in" });
          }}
        >
          <LogOut size={16} />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

function Workspace({
  session,
  sessionError,
}: {
  session: Session;
  sessionError?: string;
}) {
  const section = useDashboard((s) => s.section);
  const period = useDashboard((s) => s.period);
  const storedTeam = useDashboard((s) => s.team);
  const project = useDashboard((s) => s.project);
  const search = useDashboard((s) => s.search);
  const team = storedTeam || session.defaultTeamId;
  const { theme, setTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const standalone =
    section === "users" ||
    section === "activity" ||
    section === "transcriber" ||
    section === "leads" ||
    section === "effects";
  const url = `/api/dashboard?period=${period}&team=${team}`;
  const snapshotKey = `${session.userId}:${team}:${period}`;
  const snapshot = useDashboard((s) => s.snapshots[snapshotKey]);
  const { data, error, mutate, isValidating } = useSWR<DashboardData>(
    session.vercel && !standalone ? [url, session.userId] : null,
    { fallbackData: snapshot, keepPreviousData: false },
  );
  useEffect(() => {
    if (data) useDashboard.getState().remember(snapshotKey, data);
  }, [data, snapshotKey]);
  useEffect(() => {
    document.title = `${navigation.find((n) => n.id === section)?.name ?? "Vista general"} · Urithiru`;
  }, [section]);
  const { mutate: mutateAll } = useSWRConfig();
  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        mutate(),
        mutateAll((key) => {
          if (!Array.isArray(key) || key[1] !== session.userId) return false;
          const [path, query] = String(key[0]).split("?");
          if (!["/api/acquisition", "/api/signup-acquisition", "/api/analytics", "/api/portfolio-visitors", "/api/portfolio-funnel", "/api/logs"].includes(path)) return false;
          const params = new URLSearchParams(query);
          return params.get("team") === team &&
            params.get("period") === String(period) &&
            (!project || params.get("project") === project);
        }),
      ]);
    } finally {
      setRefreshing(false);
    }
  };
  const clerk = useClerk();
  useEffect(() => {
    if (error instanceof ApiError && [401, 403].includes(error.status)) {
      void clearPrivateCache();
      void mutateAll(() => true, undefined, { revalidate: false });
      if (error.status === 401) void clerk.signOut({ redirectUrl: "/sign-in" });
    }
  }, [error, mutateAll, clerk]);
  const current = snapshot ?? data;
  const projects = current?.projects ?? [];
  const selected = projects.find((p) => p.id === project);
  const title =
    section === "overview" && selected
      ? selected.name
      : navigation.find((n) => n.id === section)?.name;
  return (
    <div className="app-shell">
      <aside className="desktop-sidebar">
        <Sidebar />
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="flex items-center gap-3">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Abrir navegación"
                >
                  <Menu size={18} />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <SheetTitle className="sr-only">
                  Navegación de Urithiru
                </SheetTitle>
                <Sidebar onNavigate={() => setMenuOpen(false)} />
              </SheetContent>
            </Sheet>
            <span className="topbar-title">{section === "activity" ? "Tu día en GitHub" : navigation.find((n) => n.id === section)?.name}</span>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              aria-label={
                theme === "dark" ? "Activar modo claro" : "Activar modo oscuro"
              }
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </Button>
            <UserButton />
          </div>
        </header>
        <main id="main-content">
          <h1 className="sr-only">{title}</h1>
          {sessionError && (
            <Notice error>
              La sesión no se ha podido verificar: {sessionError}. Mostrando la
              última información disponible.
            </Notice>
          )}
          {section !== "settings" && !standalone && (
            <div className="toolbar">
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={team || "personal"}
                  onValueChange={(value) =>
                    useDashboard.getState().patch({
                      team: value === "personal" ? "" : value,
                      project: "",
                    })
                  }
                >
                  <SelectTrigger
                    aria-label="Equipo de Vercel"
                    className="team-select"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {session.teams.length ? (
                      session.teams.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="personal">Cuenta personal</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <Select
                  value={project || "all"}
                  onValueChange={(value) =>
                    useDashboard
                      .getState()
                      .patch({ project: value === "all" ? "" : value })
                  }
                >
                  <SelectTrigger
                    aria-label="Filtrar por proyecto"
                    className="project-select"
                  >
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
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="period-switch"
                  role="group"
                  aria-label="Periodo de analytics"
                >
                  {([1, 7, 30] as Period[]).map((p) => (
                    <button
                      key={p}
                      aria-pressed={period === p}
                      className={cn(period === p && "selected")}
                      onClick={() => useDashboard.getState().patch({ period: p })}
                    >
                      {p === 1 ? "24 horas" : `${p} días`}
                    </button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void refresh()}
                  disabled={isValidating || refreshing}
                >
                  {isValidating || refreshing ? "Actualizando" : "Actualizar"}
                </Button>
              </div>
            </div>
          )}
          {error && !standalone && (
            <Notice error>
              {error.message}.{" "}
              {data
                ? "Se conserva la última lectura."
                : "No se han podido cargar los proyectos."}
            </Notice>
          )}
          {section === "users" ? (
            <Users userId={session.userId} teams={session.teams} />
          ) : section === "activity" ? (
            <ActivityView userId={session.userId} />
          ) : section === "transcriber" ? (
            <Transcriber />
          ) : section === "leads" ? (
            <Leads />
          ) : section === "effects" ? (
            <Effects />
          ) : !session.vercel && section !== "settings" ? (
            <ConnectionEmpty />
          ) : section === "settings" ? (
            <Settings session={session} />
          ) : !data ? (
            <div className="space-y-6">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-72 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : (
            <>
              {section === "overview" && (
                <Overview
                  data={current ?? data}
                  session={session}
                  project={selected}
                  period={period}
                  team={team}
                />
              )}
              {section === "projects" && (
                <Projects
                  projects={projects.filter(
                    (p) => !project || p.id === project,
                  )}
                  teamSlug={(current ?? data).teamSlug}
                />
              )}
              {(section === "logs" || section === "errors") && (
                <Logs
                  projects={projects}
                  session={session}
                  period={period}
                  team={team}
                  projectId={project}
                  errorsOnly={section === "errors"}
                  search={search}
                />
              )}
            </>
          )}
          <footer className="page-footer">
            {data && !standalone && (
              <span>
                Última lectura:{" "}
                {new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(data.fetchedAt))}
              </span>
            )}
          </footer>
        </main>
      </div>
    </div>
  );
}

function ConnectionEmpty() {
  return (
    <div className="empty-state">
      <h2>Tu espacio está listo para conectar</h2>
      <p>
        Conecta tu cuenta de Vercel para reunir el tráfico y los logs de tus
        proyectos.
      </p>
      <Button onClick={() => navigate("settings")}>
        Configurar Vercel
      </Button>
    </div>
  );
}

function Overview({
  data,
  session,
  project,
  period,
  team,
}: {
  data: DashboardData;
  session: Session;
  project?: Project;
  period: Period;
  team: string;
}) {
  const visible = project ? [project] : data.projects;
  const available = visible.filter((p) => p.analytics);
  const active = available.filter((p) => (p.analytics?.pageviews ?? 0) > 0);
  const pageviews = available.reduce((n, p) => n + p.analytics!.pageviews, 0);
  const visitors = available.reduce((n, p) => n + p.analytics!.visitors, 0);
  const map = new Map<string, TrafficPoint>();
  for (const p of available)
    for (const point of p.analytics!.series) {
      const previous = map.get(point.timestamp) ?? {
        timestamp: point.timestamp,
        pageviews: 0,
        visitors: 0,
      };
      map.set(point.timestamp, {
        timestamp: point.timestamp,
        pageviews: previous.pageviews + point.pageviews,
        visitors: previous.visitors + point.visitors,
      });
    }
  const series = [...map.values()].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp),
  );
  const hasData = available.length > 0;
  return (
    <>
      <div className="metrics-strip overview-metrics">
        <Metric
          label="Páginas vistas"
          value={hasData ? pageviews : null}
          hint={`${available.length} de ${visible.length} proyectos con datos`}
        />
        <Metric
          label={project ? "Visitantes" : "Visitantes por proyecto"}
          value={hasData ? visitors : null}
          hint={project ? undefined : "Suma; no deduplicada entre sitios"}
        />
      </div>
      <AcquisitionOverview projects={visible} team={team} period={period} userId={session.userId} />
      <div className="overview-grid">
        <section className="panel traffic-panel">
          <div className="panel-heading">
            <h2>Páginas vistas</h2>
            <Badge variant="outline">UTC</Badge>
          </div>
          <TrafficChart data={series} hourly={period === 1} />
        </section>
        <section className="panel activity-panel">
          <div className="panel-heading">
            <h2>Proyectos por páginas vistas</h2>
          </div>
          {hasData && active.length ? (
            <div className="ranking">
              {[...active]
                .sort((a, b) => b.analytics!.pageviews - a.analytics!.pageviews)
                .slice(0, 5)
                .map((p) => (
                  <button key={p.id} onClick={() => navigate("overview", p.id)}>
                    <div>
                      <strong>{p.name}</strong>
                      <span>{formatNumber(p.analytics!.pageviews)}</span>
                    </div>
                    <div className="bar-track">
                      <span
                        style={{
                          width: `${(p.analytics!.pageviews / Math.max(pageviews, 1)) * 100}%`,
                        }}
                      />
                    </div>
                  </button>
                ))}
            </div>
          ) : (
            <div className="small-empty">
              {hasData
                ? "No hay visitas en este periodo."
                : "Todavía no hay métricas disponibles."}
            </div>
          )}
          <button className="panel-link" onClick={() => navigate("projects")}>
            Ver todos los proyectos
          </button>
        </section>
      </div>
      {!project && <UsagePanel team={team} userId={session.userId} />}
      {project ? (
        <>
        {isPortfolioProject(project) && <PortfolioFunnel project={project} team={team} period={period} userId={session.userId} />}
        {isPortfolioProject(project) && <PortfolioVisitors project={project} team={team} period={period} userId={session.userId} />}
        {isClinicProject(project) && project.analytics && <ClinicContacts project={project} team={team} period={period} userId={session.userId} />}
        <ProjectDetails
          project={project}
          team={team}
          period={period}
          userId={session.userId}
        />
        </>
      ) : (
        <Projects projects={data.projects} teamSlug={data.teamSlug} compact />
      )}
      <div className="section-heading">
        <h2>Errores y actividad</h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("errors", project?.id)}
        >
          Ver errores
        </Button>
      </div>
      <Logs
        projects={visible}
        session={session}
        period={period}
        team={team}
        projectId={project?.id ?? ""}
        errorsOnly
        compact
        search=""
      />
    </>
  );
}
function UsagePanel({ team, userId }: { team: string; userId: string }) {
  const { data, error, isLoading } = useSWR<UsageResult>(
    [`/api/usage?team=${encodeURIComponent(team)}`, userId],
    { refreshInterval: 600000, revalidateOnFocus: false },
  );
  return (
    <>
      <div className="section-heading">
        <div>
          <h2>Uso de los planes</h2>
          <p>Consumo frente a los límites gratuitos de Vercel y Neon</p>
        </div>
      </div>
      {error ? (
        <Notice error>{error.message}</Notice>
      ) : isLoading || !data ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="usage-grid">
          {data.providers.map((p) => (
            <section key={p.name} className="panel usage-card">
              <div className="panel-heading">
                <div>
                  <h2>{p.name}</h2>
                  <p>
                    {p.periodLabel}
                    {p.provider === "vercel" &&
                      ` · límites de Hobby${p.plan && p.plan !== "hobby" ? ` (tu plan: ${p.plan})` : ""}`}
                  </p>
                </div>
                <a
                  href={p.dashboardUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Abrir uso de ${p.name}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink size={14} />
                </a>
              </div>
              {p.error ? (
                <div className="small-empty">{p.error}</div>
              ) : (
                <div className="usage-meters">
                  {p.meters.map((m) => {
                    const pct = m.limit ? (m.used / m.limit) * 100 : 0;
                    return (
                      <div key={m.id}>
                        <div>
                          <span>{m.label}</span>
                          <span>
                            {formatUsage(m.used, m.unit)} /{" "}
                            {formatUsage(m.limit, m.unit)}
                          </span>
                        </div>
                        <div
                          className={cn(
                            "usage-track",
                            pct >= 90 ? "danger" : pct >= 70 && "warning",
                          )}
                          role="meter"
                          aria-label={m.label}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(pct)}
                        >
                          <span style={{ width: `${Math.min(pct, 100)}%` }} />
                        </div>
                        <small>{Math.round(pct)} % usado</small>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | null;
  hint?: string;
}) {
  return (
    <div className="metric">
      <div>
        <span>{label}</span>
      </div>
      <strong>{formatNumber(value)}</strong>
      {hint && <p>{hint}</p>}
    </div>
  );
}

const ProjectRow = memo(function ProjectRow({
  project: p,
  teamSlug,
}: {
  project: Project;
  teamSlug: string;
}) {
  const favorite = useDashboard((s) => s.favorites.includes(p.id));
  const label =
    p.deploymentState === "READY"
      ? "Publicado"
      : p.deploymentState === "ERROR"
        ? "Fallido"
        : p.deploymentState === "NONE"
          ? "Sin despliegue"
          : p.deploymentState;
  return (
    <tr>
      <td>
        <div className="project-cell">
          <button
            className="favorite-button"
            aria-label={`${favorite ? "Quitar de" : "Añadir a"} favoritos: ${p.name}`}
            aria-pressed={favorite}
            onClick={() => useDashboard.getState().favorite(p.id)}
          >
            <Star size={14} fill={favorite ? "currentColor" : "none"} />
          </button>
          <button
            className="project-title"
            onClick={() => navigate("overview", p.id)}
          >
            <span>
              <strong>{p.name}</strong>
              <small>{p.domain ?? p.framework ?? "Sin dominio"}</small>
            </span>
          </button>
        </div>
      </td>
      <td className="tabular-nums text-right">
        {formatNumber(p.analytics?.visitors)}
      </td>
      <td className="tabular-nums text-right font-medium">
        {formatNumber(p.analytics?.pageviews)}
      </td>
      <td>
        <Badge
          variant="outline"
          className={cn(
            "deployment-badge",
            p.deploymentState === "ERROR" && "danger",
          )}
        >
          <span
            className={cn(
              "status-dot",
              p.deploymentState !== "READY" && "status-muted",
              p.deploymentState === "ERROR" && "status-error",
            )}
          />
          {label}
        </Badge>
      </td>
      <td>
        {p.analyticsError ? (
          <span className="source-error" title={p.analyticsError}>
            Error al consultar
          </span>
        ) : p.analytics ? (
          <span className="source-status">Conectado</span>
        ) : (
          <span className="text-muted-foreground">Desactivado</span>
        )}
      </td>
      <td>
        {teamSlug ? (
          <a
            className="external-link"
            href={`https://vercel.com/${encodeURIComponent(teamSlug)}/${encodeURIComponent(p.name)}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Abrir ${p.name} en Vercel`}
          >
            <ArrowUpRight size={16} />
          </a>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Ver ${p.name}`}
            onClick={() => navigate("overview", p.id)}
          >
            <ChevronRight size={16} />
          </Button>
        )}
      </td>
    </tr>
  );
});
function Projects({
  projects,
  teamSlug,
  compact = false,
}: {
  projects: Project[];
  teamSlug: string;
  compact?: boolean;
}) {
  const search = useDashboard((s) => s.search);
  const favorites = useDashboard((s) => s.favorites);
  const [sort, setSort] = useState("traffic");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyActive, setOnlyActive] = useState(false);
  const rows = projects
    .filter(
      (p) =>
        (!onlyFavorites || favorites.includes(p.id)) &&
        (!onlyActive || (p.analytics?.pageviews ?? 0) > 0) &&
        `${p.name} ${p.domain}`.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : (b.analytics?.pageviews ?? -1) - (a.analytics?.pageviews ?? -1),
    );
  const pagination = usePagination(rows, JSON.stringify([teamSlug, search, sort, onlyFavorites, onlyActive]));
  return (
    <section className="panel projects-panel">
      <div className="panel-heading">
        <h2>Proyectos</h2>
        <div className="table-actions">
          <Button
            variant={onlyActive ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={onlyActive}
            onClick={() => setOnlyActive(!onlyActive)}
          >
            Con tráfico
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Mostrar solo favoritos"
            aria-pressed={onlyFavorites}
            onClick={() => setOnlyFavorites(!onlyFavorites)}
          >
            <Star size={14} fill={onlyFavorites ? "currentColor" : "none"} />
          </Button>
        </div>
      </div>
      <div className="table-toolbar">
        <div className="search-field">
          <Search size={15} />
          <Input
            aria-label="Buscar proyecto"
            placeholder="Buscar proyecto…"
            value={search}
            onChange={(e) =>
              useDashboard.getState().patch({ search: e.target.value })
            }
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSort(sort === "traffic" ? "name" : "traffic")}
        >
          <ArrowDownUp size={13} />
          {sort === "traffic" ? "Por tráfico" : "Por nombre"}
        </Button>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Proyecto</th>
              <th className="text-right">Visitantes</th>
              <th className="text-right">Páginas vistas</th>
              <th>Producción</th>
              <th>Analytics</th>
              <th>
                <span className="sr-only">Abrir proyecto</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {pagination.rows.map((p) => (
              <ProjectRow key={p.id} project={p} teamSlug={teamSlug} />
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <div className="small-empty">
          {projects.length
            ? "Ningún proyecto coincide con estos filtros."
            : "Este equipo todavía no tiene proyectos."}
        </div>
      )}
      <TablePagination label="proyectos" page={pagination.page} total={rows.length} onPageChange={pagination.setPage} />
      {compact && rows.length > TABLE_PAGE_SIZE && (
        <button className="panel-link" onClick={() => navigate("projects")}>
          Ver los {rows.length} proyectos
        </button>
      )}
    </section>
  );
}

function ProjectDetails({
  project,
  team,
  period,
  userId,
}: {
  project: Project;
  team: string;
  period: Period;
  userId: string;
}) {
  const { data, error } = useSWR<Details>(
    project.analytics
      ? [
          `/api/analytics?team=${team}&project=${project.id}&period=${period}`,
          userId,
        ]
      : null,
  );
  if (!project.analytics)
    return (
      <Notice>
        {project.analyticsError ??
          "Activa Web Analytics en Vercel para consultar las páginas, fuentes y países de este proyecto."}
      </Notice>
    );
  if (error) return <Notice error>{error.message}</Notice>;
  return (
    <div className="breakdowns">
      {[
        ...(data?.domains?.length
          ? [{ title: "Dominios", rows: data.domains }]
          : []),
        { title: "Páginas", rows: data?.pages },
        { title: "Fuentes", rows: data?.referrers },
        { title: "Países", rows: data?.countries },
        { title: "Dispositivos", rows: data?.devices },
      ].map((group) => (
        <section className="panel" key={`${team}:${project.id}:${period}:${group.title}`}>
          <div className="panel-heading">
            <h2>{group.title}</h2>
            <span className="text-xs text-muted-foreground">
              Páginas vistas
            </span>
          </div>
          {!group.rows ? (
            <Skeleton className="h-36 m-4" />
          ) : (
            <BreakdownRows rows={group.rows} label={group.title} />
          )}
        </section>
      ))}
    </div>
  );
}
function BreakdownRows({ rows, label }: { rows: Breakdown[]; label: string }) {
  const pagination = usePagination(rows);
  return (
    <>
    <div className="breakdown-rows">
      {pagination.rows.map((r, i) => (
        <div key={`${r.label}-${i}`}>
          <span title={r.label}>{r.label}</span>
          <strong>{formatNumber(r.pageviews)}</strong>
        </div>
      ))}
      {!rows.length && (
        <div className="small-empty">Sin actividad en este periodo.</div>
      )}
    </div>
    <TablePagination label={label} page={pagination.page} total={rows.length} onPageChange={pagination.setPage} />
    </>
  );
}

const PROVIDERS: Record<LogProvider, string> = {
  vercel: "Vercel",
  sentry: "Sentry",
  supabase: "Supabase",
};

function Logs({
  projects,
  session,
  team,
  projectId,
  period,
  errorsOnly,
  compact = false,
  search,
}: {
  projects: Project[];
  session: Session;
  team: string;
  projectId: string;
  period: Period;
  errorsOnly: boolean;
  compact?: boolean;
  search: string;
}) {
  const [level, setLevel] = useState("all");
  const [provider, setProvider] = useState<"all" | LogProvider>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const multiSource = session.sentry || session.supabase;
  const { data, error, isValidating, mutate } = useSWR<LogResult>(
    [
      `/api/logs?team=${team}&period=${period}&project=${projectId}&errors=${errorsOnly ? 1 : 0}`,
      session.userId,
    ],
  );
  const logs = (data?.logs ?? []).filter(
    (l) =>
      (level === "all" || l.level === level) &&
      (provider === "all" || (l.provider ?? "vercel") === provider) &&
      `${l.projectName} ${l.message} ${l.path} ${l.statusCode}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const failed = projects.filter((p) => p.deploymentState === "ERROR");
  const pagination = usePagination(logs, JSON.stringify([session.userId, team, projectId, period, errorsOnly, search, level, provider]));
  return (
    <div className="logs-section">
      {errorsOnly && failed.length > 0 && (
        <Notice error>
          {failed.length} despliegue(s) de producción fallidos:{" "}
          {failed.map((p) => p.name).join(", ")}.
        </Notice>
      )}
      {!session.drains && !compact && (
        <Notice>
          Lectura en vivo limitada a los despliegues actuales. Para conservar y
          buscar errores históricos, conecta Neon y configura un Log Drain.{" "}
          <button className="text-link" onClick={() => navigate("settings")}>
            Ver configuración
          </button>
        </Notice>
      )}
      {error && (
        <Notice error>
          {error.message}
          <Button variant="ghost" size="sm" onClick={() => mutate()}>
            Reintentar
          </Button>
        </Notice>
      )}
      <section className="panel logs-panel">
        {!compact && (
          <div className="table-toolbar logs-toolbar">
            <div className="search-field">
              <Search size={15} />
              <Input
                aria-label="Buscar logs"
                placeholder="Buscar mensaje, ruta o proyecto…"
                value={search}
                onChange={(e) =>
                  useDashboard.getState().patch({ search: e.target.value })
                }
              />
            </div>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger aria-label="Filtrar nivel de log">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["all", "info", "warning", "error", "fatal", "debug"].map(
                  (l) => (
                    <SelectItem key={l} value={l}>
                      {l === "all" ? "Todos los niveles" : l}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
            {multiSource && (
              <Select
                value={provider}
                onValueChange={(v) => setProvider(v as typeof provider)}
              >
                <SelectTrigger aria-label="Filtrar fuente">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las fuentes</SelectItem>
                  <SelectItem value="vercel">Vercel</SelectItem>
                  {session.sentry && (
                    <SelectItem value="sentry">Sentry</SelectItem>
                  )}
                  {session.supabase && (
                    <SelectItem value="supabase">Supabase</SelectItem>
                  )}
                </SelectContent>
              </Select>
            )}
          </div>
        )}
        {!data && !error ? (
          <div className="p-5 space-y-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : logs.length ? (
          <div className="log-list">
            {pagination.rows.map((log) => (
              <div key={`${log.projectId}:${log.id}`}>
                <div className="log-row-container">
                  <button
                    className={cn("log-row", expanded === log.id && "expanded")}
                    aria-expanded={expanded === log.id}
                    onClick={() =>
                      setExpanded(expanded === log.id ? null : log.id)
                    }
                  >
                    <span className="log-time">
                      {new Intl.DateTimeFormat("es", {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                        ...(period > 1
                          ? { day: "2-digit", month: "2-digit" }
                          : {}),
                      }).format(new Date(log.timestamp))}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        ["error", "fatal"].includes(log.level) ||
                          (log.statusCode ?? 0) >= 500
                          ? "danger"
                          : "",
                      )}
                    >
                      {log.level}
                    </Badge>
                    {multiSource && (
                      <span className="log-provider">
                        {PROVIDERS[log.provider ?? "vercel"]}
                      </span>
                    )}
                    <span className="log-project">{log.projectName}</span>
                    <span className="log-message">
                      {log.message || log.path || "Petición sin mensaje"}
                      {expanded === log.id && (
                        <small>
                          {[
                            log.path,
                            log.statusCode && `HTTP ${log.statusCode}`,
                            log.source,
                            log.count && `${log.count} eventos`,
                            log.deploymentId,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      )}
                    </span>
                    {log.statusCode && (
                      <span
                        className={cn(
                          "log-code",
                          log.statusCode >= 500 && "text-destructive",
                        )}
                      >
                        {log.statusCode}
                      </span>
                    )}
                    {!log.statusCode && log.count ? (
                      <span className="log-code">×{log.count}</span>
                    ) : null}
                  </button>
                  <CopyLogButton log={log} />
                </div>
                {expanded === log.id && log.url && (
                  <a
                    className="text-link log-link"
                    href={log.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir en {PROVIDERS[log.provider]}
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="log-empty">
            <h3>
              {search || level !== "all"
                ? "No hay coincidencias"
                : errorsOnly
                  ? "No se han recibido errores"
                  : "No se han recibido logs"}
            </h3>
            {data?.mode !== "history" && (
              <p>
                La lectura en vivo cubre una ventana breve; no confirma la
                ausencia de errores anteriores.
              </p>
            )}
          </div>
        )}
        {data && <TablePagination label={errorsOnly ? "errores" : "logs"} page={pagination.page} total={logs.length} onPageChange={pagination.setPage} />}
        {data?.truncated && (
          <Notice>
            La consulta alcanzó su límite de eventos. Filtra por proyecto para
            reducir el volumen.
          </Notice>
        )}
        <div className="logs-footer">
          <span>
            {isValidating
              ? multiSource
                ? "Consultando fuentes…"
                : "Consultando Vercel…"
              : data?.mode === "history"
                ? "Histórico de Neon"
                : "Lectura en vivo"}
          </span>
        </div>
      </section>
      {data?.issues.length ? (
        <details className="coverage">
          <summary>
            {data.issues.length} avisos de lectura parcial o no disponible
          </summary>
          {data.issues.map((i, index) => (
            <p key={index}>
              <strong>
                {projects.find((p) => p.id === i.projectId)?.name ??
                  i.projectId}
                :
              </strong>{" "}
              {i.message}
            </p>
          ))}
        </details>
      ) : null}
    </div>
  );
}

function Settings({ session }: { session: Session }) {
  const { theme, setTheme } = useTheme();
  const [cleared, setCleared] = useState(false);
  const { mutate } = useSWRConfig();
  return (
    <div className="settings-layout">
      <section className="panel">
        <div className="panel-heading">
          <h2>Conexiones</h2>
        </div>
        <div className="setting-row">
          <div>
            <h3>Vercel</h3>
            <p>Proyectos, Web Analytics y logs de producción.</p>
          </div>
          <Badge variant="outline">
            {session.vercel ? "Conectado" : "Pendiente"}
          </Badge>
        </div>
        <div className="setting-row">
          <div>
            <h3>Usuarios de tus proyectos</h3>
            <p>
              Detecta los proyectos con Clerk en producción desde Vercel y
              selecciona cuál consultar en Usuarios. Las claves protegidas
              necesitan una conexión propia en el servidor de Urithiru.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate("users")}>
            Ver usuarios
          </Button>
        </div>
        <div className="setting-row">
          <div>
            <h3>Facturación de Diariamente</h3>
            <p>
              Muestra el plan de cada usuario y permite dar acceso de por vida o
              fijar el precio de una clínica. Configura{" "}
              <code>DIARIAMENTE_API_URL</code> y{" "}
              <code>DIARIAMENTE_ADMIN_API_SECRET</code> en el servidor.
            </p>
          </div>
          <Badge variant="outline">
            {session.diariamenteBilling ? "Configurado" : "Opcional"}
          </Badge>
        </div>
        <div className="setting-row">
          <div>
            <h3>Neon + Log Drain</h3>
            <p>
              Guarda los logs recibidos y permite consultar errores históricos.
            </p>
          </div>
          <Badge variant="outline">
            {session.drains ? "Configurado" : "Opcional"}
          </Badge>
        </div>
        <div className="setting-row">
          <div>
            <h3>Sentry</h3>
            <p>
              Issues sin resolver de la organización, junto a los logs de cada
              proyecto.
            </p>
          </div>
          <Badge variant="outline">
            {session.sentry ? "Configurado" : "Opcional"}
          </Badge>
        </div>
        <div className="setting-row">
          <div>
            <h3>Supabase</h3>
            <p>
              Avisos y errores de Postgres, Auth, API y Edge Functions de las
              últimas 24 horas.
            </p>
          </div>
          <Badge variant="outline">
            {session.supabase ? "Configurado" : "Opcional"}
          </Badge>
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>Conectar Sentry y Supabase</h2>
        </div>
        <ol className="setup-steps">
          <li>
            <strong>Sentry</strong>
            <p>
              Crea un token con permisos <code>org:read</code>,{" "}
              <code>project:read</code> y <code>event:read</code>. Configura{" "}
              <code>SENTRY_AUTH_TOKEN</code>, <code>SENTRY_ORG</code> y{" "}
              <code>SENTRY_URL</code> (p. ej. <code>https://de.sentry.io</code>
              ).
            </p>
          </li>
          <li>
            <strong>Supabase</strong>
            <p>
              Crea un token de acceso personal y guárdalo como{" "}
              <code>SUPABASE_ACCESS_TOKEN</code>.
            </p>
          </li>
          <li>
            <strong>Emparejar proyectos</strong>
            <p>
              Se emparejan por nombre con los de Vercel. Para el resto usa{" "}
              <code>SENTRY_PROJECTS</code> y <code>SUPABASE_PROJECTS</code> con
              pares <code>origen:proyecto-vercel</code> separados por comas.
            </p>
          </li>
        </ol>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>Activar el histórico de logs</h2>
        </div>
        <ol className="setup-steps">
          <li>
            <strong>Conecta una base de datos Neon</strong>
            <p>
              Configura <code>DATABASE_URL</code> y ejecuta{" "}
              <code>pnpm db:migrate</code>.
            </p>
          </li>
          <li>
            <strong>Crea un Log Drain en Vercel</strong>
            <p>
              Destino HTTPS: <code>/api/drains/logs</code>. Formato JSON o
              NDJSON, entorno de producción y los proyectos que quieras
              conservar.
            </p>
          </li>
          <li>
            <strong>Configura la firma del Drain</strong>
            <p>
              Guarda su secreto como <code>VERCEL_DRAIN_SECRET</code>. Si Vercel
              solicita verificar el destino, configura{" "}
              <code>VERCEL_DRAIN_VERIFY</code>.
            </p>
          </li>
        </ol>
        <div className="panel-padding">
          <a
            className="text-link"
            href="https://vercel.com/docs/drains/using-drains"
            target="_blank"
            rel="noreferrer"
          >
            Documentación de Vercel
            <ExternalLink size={13} />
          </a>
          <p className="text-xs text-muted-foreground mt-3">
            La disponibilidad y retención dependen de tu plan. El histórico
            empieza cuando el Drain comienza a enviar eventos.
          </p>
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>Preferencias</h2>
        </div>
        <div className="setting-row">
          <div>
            <h3>Apariencia</h3>
          </div>
          <Select value={theme ?? "dark"} onValueChange={setTheme}>
            <SelectTrigger aria-label="Apariencia" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="light">Claro</SelectItem>
              <SelectItem value="dark">Oscuro</SelectItem>
              <SelectItem value="system">Sistema</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="setting-row">
          <div>
            <h3>Caché local</h3>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              useDashboard.getState().patch({ snapshots: {} });
              await mutate(
                (key) =>
                  Array.isArray(key) && String(key[0]).startsWith("/api/"),
                undefined,
                { revalidate: true },
              );
              setCleared(true);
            }}
          >
            {cleared ? "Caché renovada" : "Renovar caché"}
          </Button>
        </div>
        <div className="panel-padding">
          <p className="text-xs text-muted-foreground">
            En iPhone: Safari → Compartir → Añadir a la pantalla de inicio.
          </p>
        </div>
      </section>
    </div>
  );
}
