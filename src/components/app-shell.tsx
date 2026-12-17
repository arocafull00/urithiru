"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR, { SWRConfig, useSWRConfig } from "swr";
import { SignIn, UserButton, useClerk, useUser } from "@clerk/nextjs";
import {
  Captions,
  ClipboardCheck,
  Clapperboard,
  FolderKanban,
  Inbox,
  GitCommitHorizontal,
  LayoutDashboard,
  Menu,
  Radar,
  Settings2,
  Terminal,
  Users as UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { SessionContext } from "@/hooks/use-dashboard-data";
import { ApiError, fetcher } from "@/lib/fetcher";
import type { Session } from "@/lib/types";
import { cn } from "@/lib/utils";
import { clearPrivateCache, useDashboard } from "@/stores/dashboard";
import { Notice } from "./notice";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./ui/sheet";
import { Skeleton } from "./ui/skeleton";

type NavItem = { href: string; name: string; icon: LucideIcon };
const MAIN: NavItem[] = [
  { href: "/", name: "Resumen", icon: LayoutDashboard },
  { href: "/projects", name: "Proyectos", icon: FolderKanban },
  { href: "/requests", name: "Solicitudes", icon: Inbox },
  { href: "/users", name: "Usuarios", icon: UsersIcon },
  { href: "/logs", name: "Logs", icon: Terminal },
  { href: "/activity", name: "Actividad", icon: GitCommitHorizontal },
];
const TOOLS: NavItem[] = [
  { href: "/transcriber", name: "Transcriptor", icon: Captions },
  { href: "/leads", name: "Buscar clientes", icon: Radar },
  { href: "/diagnostics", name: "Diagnóstico", icon: ClipboardCheck },
  { href: "/effects", name: "Efectos", icon: Clapperboard },
];
const SETTINGS: NavItem = {
  href: "/settings",
  name: "Configuración",
  icon: Settings2,
};

function Brand() {
  return <span className="brand">urithiru</span>;
}

export function AppShell({
  configured,
  children,
}: {
  configured: boolean;
  children: React.ReactNode;
}) {
  if (!configured)
    return (
      <div className="auth-page">
        <Brand />
        <div className="auth-intro">
          <h1>Conecta Urithiru</h1>
          <p>Configura Clerk en el servidor para iniciar sesión.</p>
          <code>pnpm dlx clerk@latest init</code>
          <p className="mt-3">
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
      <SessionGate>{children}</SessionGate>
    </SWRConfig>
  );
}

function SessionGate({ children }: { children: React.ReactNode }) {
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
    void Promise.resolve(useDashboard.persist.rehydrate()).then(() =>
      setHydrated(true),
    );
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
    return error ? (
      <div className="auth-page">
        <Brand />
        <Notice error>{error.message}</Notice>
        <Button
          disabled={isValidating}
          onClick={() => mutate(["/api/session", user?.id ?? "session"])}
        >
          Reintentar
        </Button>
      </div>
    ) : (
      <LoadingShell />
    );
  return (
    <SessionContext.Provider value={active}>
      <Workspace session={active} sessionError={error?.message}>
        {children}
      </Workspace>
    </SessionContext.Provider>
  );
}

function LoadingShell() {
  return (
    <div
      className="mx-auto w-full max-w-[1000px] space-y-6 p-8"
      role="status"
      aria-label="Cargando Urithiru"
    >
      <Brand />
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: { href: string; name: string; icon?: LucideIcon };
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium",
        active
          ? "bg-primary-soft text-link"
          : "text-secondary-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      {item.icon && <item.icon size={16} aria-hidden="true" className="shrink-0" />}
      <span className="truncate">{item.name}</span>
    </Link>
  );
}

function Sidebar({
  session,
  onNavigate,
}: {
  session: Session;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const storedTeam = useDashboard((s) => s.team);
  const team = storedTeam || session.defaultTeamId;
  const period = useDashboard((s) => s.period);
  const favorites = useDashboard((s) => s.favorites);
  const projects = useDashboard(
    (s) => s.snapshots[`${session.userId}:${team}:${period}`]?.projects,
  );
  const pinned = (projects ?? []).filter((p) => favorites.includes(p.id));
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <div className="flex h-full flex-col gap-5 bg-sidebar px-3 pt-4 pb-3">
      <Link href="/" onClick={onNavigate} className="brand px-2.5">
        urithiru
      </Link>
      {session.teams.length > 1 && (
        <Select
          value={team}
          onValueChange={(value) =>
            useDashboard.getState().patch({ team: value })
          }
        >
          <SelectTrigger aria-label="Equipo de Vercel" className="w-full bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {session.teams.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <nav
        aria-label="Navegación principal"
        className="-mx-1 flex-1 space-y-5 overflow-y-auto px-1"
      >
        <div className="space-y-0.5">
          {MAIN.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={isActive(item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
        {pinned.length > 0 && (
          <div className="space-y-0.5">
            <p className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
              Favoritos
            </p>
            {pinned.map((p) => (
              <NavLink
                key={p.id}
                item={{ href: `/projects/${p.id}`, name: p.name }}
                active={pathname === `/projects/${p.id}`}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
        <div className="space-y-0.5">
          <p className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
            Herramientas
          </p>
          {TOOLS.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={isActive(item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </nav>
      <div className="space-y-2 border-t pt-3">
        <NavLink
          item={SETTINGS}
          active={isActive(SETTINGS.href)}
          onNavigate={onNavigate}
        />
        <div className="flex items-center gap-2.5 px-2.5 py-1">
          <UserButton />
          <span className="truncate text-sm text-secondary-foreground">
            {session.name}
          </span>
        </div>
      </div>
    </div>
  );
}

function Workspace({
  session,
  sessionError,
  children,
}: {
  session: Session;
  sessionError?: string;
  children: React.ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)] print:block">
      <aside className="sticky top-0 hidden h-dvh border-r lg:block print:hidden">
        <Sidebar session={session} />
      </aside>
      <div className="min-w-0">
        <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background px-3 lg:hidden print:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Abrir navegación">
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetTitle className="sr-only">Navegación de Urithiru</SheetTitle>
              <Sidebar session={session} onNavigate={() => setMenuOpen(false)} />
            </SheetContent>
          </Sheet>
          <Brand />
        </div>
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1280px] px-4 pt-6 pb-16 sm:px-8 lg:pt-8 print:max-w-none print:p-0"
        >
          {sessionError && (
            <Notice error>
              La sesión no se ha podido verificar: {sessionError}. Mostrando la
              última información disponible.
            </Notice>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
