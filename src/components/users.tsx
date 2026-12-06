"use client";

import { memo, useCallback, useEffect, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { useCachedSWR } from "@/hooks/use-cached-swr";
import { useSession, useTeam } from "@/hooks/use-dashboard-data";
import { formatDateTime, formatNumber, formatTime } from "@/lib/format";
import type {
  ClerkProject,
  ClerkProjectsResult,
  DiariamenteUser,
  UsersResult,
} from "@/lib/types";
import { USERS_PAGE_SIZE, type UsersOrderBy } from "@/lib/user-data";
import { useDashboard } from "@/stores/dashboard";
import { DeleteUserDialog } from "./delete-user-dialog";
import { Notice } from "./notice";
import { PageHeader, RefreshButton } from "./page-header";
import { SearchInput } from "./projects";
import { SignupSummaryPanel } from "./signup-summary";
import { SortableTh } from "./sortable-th";
import { Stat, StatRow } from "./stat";
import { TablePagination } from "./table-pagination";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { UserAcquisition } from "./user-acquisition";
import { UserActionsCell, UserPlanCell } from "./user-billing";

const sortableColumns = [
  { field: "first_name", label: "Usuario", sortLabel: "nombre de usuario" },
  { field: "created_at", label: "Registro", sortLabel: "fecha de registro" },
  { field: "last_sign_in_at", label: "Último acceso", sortLabel: "último acceso" },
  { field: "email_address", label: "Correo", sortLabel: "dirección de correo" },
] as const;
const PERIODS = [
  [0, "Usuarios totales"],
  [1, "Nuevos en 24 horas"],
  [7, "Nuevos en 7 días"],
  [30, "Nuevos en 30 días"],
] as const;
const ROLES: Record<string, string> = {
  patient: "Paciente",
  psychologist: "Psicóloga",
  clinic: "Clínica",
  admin: "Administrador",
};

const date = (value: number | null) =>
  value === null ? "Sin accesos" : formatDateTime(value);
const emailState = (user: DiariamenteUser) =>
  !user.email
    ? "Sin correo"
    : user.emailVerified
      ? "Verificado"
      : "Sin verificar";

function withoutDeletedUser(data: UsersResult, id: string): UsersResult {
  if (!data.project.billing) return data;
  const user = data.users.find((user) => user.id === id);
  if (!user) return data;
  const ageInDays = (Date.parse(data.fetchedAt) - user.createdAt) / 86400000;
  return {
    ...data,
    users: data.users.filter((user) => user.id !== id),
    total: Math.max(0, data.total - 1),
    filteredTotal: Math.max(0, data.filteredTotal - 1),
    newUsers: {
      day: Math.max(0, data.newUsers.day - Number(ageInDays <= 1)),
      week: Math.max(0, data.newUsers.week - Number(ageInDays <= 7)),
      month: Math.max(0, data.newUsers.month - Number(ageInDays <= 30)),
    },
  };
}

type UserItemProps = {
  user: DiariamenteUser;
  onUpdated: () => void;
  onDeleted: (id: string) => void;
  showBilling: boolean;
  acquisitionStatus: UsersResult["acquisition"];
  source: string;
};

const UserCard = memo(function UserCard({
  user,
  onUpdated,
  onDeleted,
  showBilling,
  acquisitionStatus,
  source,
}: UserItemProps) {
  const role = !user.billing
    ? "Perfil no disponible"
    : (ROLES[user.billing.role ?? ""] ?? "Sin perfil");
  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <strong className="block truncate font-medium">{user.name}</strong>
          <span className="block truncate text-sm text-muted-foreground">
            {user.email ?? "Sin correo"}
          </span>
        </div>
        {showBilling && (
          <span className="shrink-0 text-xs text-muted-foreground">{role}</span>
        )}
      </div>
      <dl className="m-0 mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Registro</dt>
          <dd className="m-0">
            <time dateTime={new Date(user.createdAt).toISOString()}>
              {date(user.createdAt)}
            </time>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Último acceso</dt>
          <dd className="m-0">{date(user.lastSignInAt)}</dd>
        </div>
      </dl>
      <details className="mt-3 text-sm">
        <summary className="w-fit text-muted-foreground hover:text-foreground">
          Más detalles<span className="sr-only"> de {user.name}</span>
        </summary>
        <dl className="m-0 mt-3 space-y-3">
          <div>
            <dt className="text-xs text-muted-foreground">Correo</dt>
            <dd className="m-0">{emailState(user)}</dd>
          </div>
          {showBilling && (
            <>
              <div>
                <dt className="text-xs text-muted-foreground">Origen del alta</dt>
                <dd className="m-0">
                  <UserAcquisition
                    acquisition={user.acquisition}
                    status={acquisitionStatus}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Plan</dt>
                <dd className="m-0">
                  <UserPlanCell billing={user.billing} />
                </dd>
              </div>
            </>
          )}
        </dl>
        {showBilling && (
          <div className="mt-4 flex flex-col items-start gap-2">
            <UserActionsCell user={user} onUpdated={onUpdated} source={source} />
            <DeleteUserDialog user={user} onDeleted={onDeleted} source={source} />
          </div>
        )}
      </details>
    </li>
  );
});

const UserRow = memo(function UserRow({
  user,
  onUpdated,
  onDeleted,
  showBilling,
  acquisitionStatus,
  source,
}: UserItemProps) {
  return (
    <tr className="align-top">
      <td className="max-w-64">
        <strong className="block truncate font-medium">{user.name}</strong>
        <span className="block truncate text-xs text-muted-foreground">
          {user.email ?? "Sin correo"}
        </span>
      </td>
      <td className="whitespace-nowrap">
        <time dateTime={new Date(user.createdAt).toISOString()}>
          {date(user.createdAt)}
        </time>
      </td>
      <td className="whitespace-nowrap">{date(user.lastSignInAt)}</td>
      <td
        className={
          user.email && !user.emailVerified ? "text-warn" : "text-muted-foreground"
        }
      >
        {emailState(user)}
      </td>
      {showBilling && (
        <>
          <td>
            <UserAcquisition
              acquisition={user.acquisition}
              status={acquisitionStatus}
            />
          </td>
          <td>
            <UserPlanCell billing={user.billing} />
          </td>
          <td>
            <div className="flex flex-col items-end gap-2">
              <UserActionsCell user={user} onUpdated={onUpdated} source={source} />
              <DeleteUserDialog user={user} onDeleted={onDeleted} source={source} />
            </div>
          </td>
        </>
      )}
    </tr>
  );
});

export default function Users() {
  const session = useSession();
  const userId = session.userId;
  const team = useTeam();
  const selected = useDashboard((s) => s.usersProject);
  const { data: catalog, error, isValidating } =
    useCachedSWR<ClerkProjectsResult>(
      `/api/users/projects?${new URLSearchParams({ team })}`,
      userId,
    );
  const project =
    catalog?.projects.find((item) => item.id === selected) ??
    catalog?.projects.find((item) => item.connected && item.billing) ??
    catalog?.projects.find((item) => item.connected) ??
    catalog?.projects[0];
  return (
    <>
      <PageHeader title="Usuarios">
        <Select
          value={project?.id ?? ""}
          disabled={!catalog?.projects.length}
          onValueChange={(value) =>
            useDashboard.getState().patch({ usersProject: value })
          }
        >
          <SelectTrigger aria-label="Proyecto" className="w-full sm:w-56">
            <SelectValue
              placeholder={
                isValidating ? "Buscando proyectos…" : "Sin proyectos con Clerk"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {[true, false].map(
              (connected) =>
                catalog?.projects.some(
                  (item) => item.connected === connected,
                ) && (
                  <SelectGroup key={String(connected)}>
                    <SelectLabel>
                      {connected ? "Conectados" : "Por conectar"}
                    </SelectLabel>
                    {catalog.projects
                      .filter((item) => item.connected === connected)
                      .map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                  </SelectGroup>
                ),
            )}
          </SelectContent>
        </Select>
        <RefreshButton />
      </PageHeader>
      {error && <Notice error>{error.message}</Notice>}
      {catalog?.issues.map((issue) => <Notice key={issue}>{issue}</Notice>)}
      {!catalog && !error && <Skeleton className="h-72 w-full" />}
      {catalog && !project && (
        <div className="empty-state">
          <h2>Sin proyectos con Clerk en producción</h2>
          <p>
            Urithiru detecta los proyectos de este equipo que tienen Clerk
            configurado en Vercel.
          </p>
        </div>
      )}
      {project && !project.connected && (
        <div className="max-w-[65ch] space-y-3">
          <h2>Conecta {project.name}</h2>
          <p className="text-muted-foreground">
            Vercel tiene variables de Clerk para este proyecto, pero su clave
            está protegida y no se puede comprobar que sea de producción.
          </p>
          <p className="break-words">
            Configura <code>{project.secretKeyVariable}</code> en el servidor de
            Urithiru con la clave de producción de Clerk de {project.name} y
            vuelve a desplegar.
          </p>
        </div>
      )}
      {project?.connected && (
        <ProjectUsers
          key={`${team}:${project.id}`}
          userId={userId}
          project={project}
          team={team}
        />
      )}
    </>
  );
}

function ProjectUsers({
  userId,
  project,
  team,
}: {
  userId: string;
  project: ClerkProject;
  team: string;
}) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    query: "",
    period: 0,
    page: 0,
    orderBy: "-created_at" as UsersOrderBy,
  });
  const { mutate: mutateCached } = useSWRConfig();
  useEffect(() => {
    const timer = setTimeout(
      () =>
        setFilters((previous) =>
          previous.query === search.trim()
            ? previous
            : { ...previous, query: search.trim(), page: 0 },
        ),
      300,
    );
    return () => clearTimeout(timer);
  }, [search]);
  const source = new URLSearchParams({ project: project.id, team }).toString();
  const url = `/api/users?${new URLSearchParams({
    project: project.id,
    team,
    q: filters.query,
    period: String(filters.period),
    page: String(filters.page),
    pageSize: String(USERS_PAGE_SIZE),
    orderBy: filters.orderBy,
  })}`;
  const key = `${userId}:${url}`;
  const snapshot = useDashboard((s) => s.userSnapshots[key]);
  const lastSnapshot = useDashboard(
    (s) =>
      Object.entries(s.userSnapshots).findLast(([cachedKey]) =>
        cachedKey.startsWith(`${userId}:/api/users?${source}&`),
      )?.[1],
  );
  const { data, error, isValidating, mutate } = useSWR<UsersResult>(
    [url, userId],
    {
      fallbackData: snapshot,
      keepPreviousData: false,
      onSuccess: (result) => {
        const last = Math.max(
          0,
          Math.ceil(result.filteredTotal / USERS_PAGE_SIZE) - 1,
        );
        setFilters((previous) =>
          previous.page > last ? { ...previous, page: last } : previous,
        );
      },
    },
  );
  useEffect(() => {
    if (data) useDashboard.getState().rememberUsers(key, data);
  }, [data, key]);
  const current = snapshot ?? data;
  const refresh = useCallback(() => {
    void mutate();
    void mutateCached(
      (cached) =>
        Array.isArray(cached) &&
        typeof cached[0] === "string" &&
        cached[0].startsWith("/api/signup-acquisition?"),
    );
  }, [mutate, mutateCached]);
  const onDeleted = useCallback(
    (id: string) => {
      const state = useDashboard.getState();
      state.patch({
        userSnapshots: Object.fromEntries(
          Object.entries(state.userSnapshots).map(([cachedKey, result]) => [
            cachedKey,
            withoutDeletedUser(result, id),
          ]),
        ),
      });
      void mutateCached<UsersResult>(
        (cached) =>
          Array.isArray(cached) &&
          typeof cached[0] === "string" &&
          cached[0].startsWith("/api/users?"),
        (result) => result && withoutDeletedUser(result, id),
        { revalidate: true },
      );
    },
    [mutateCached],
  );
  const summary = current ?? lastSnapshot;
  const counts: Record<number, number | undefined> = {
    0: summary?.total,
    1: summary?.newUsers.day,
    7: summary?.newUsers.week,
    30: summary?.newUsers.month,
  };
  const columns = project.billing ? 7 : 4;
  const emptyMessage = filters.query
    ? "Ningún usuario coincide con esta búsqueda."
    : filters.period
      ? "No se han registrado usuarios en este periodo."
      : `${project.name} todavía no tiene usuarios registrados.`;
  const item = (user: DiariamenteUser) => ({
    user,
    onUpdated: refresh,
    onDeleted,
    showBilling: project.billing,
    acquisitionStatus: current?.acquisition,
    source,
  });
  return (
    <>
      {error && (
        <Notice
          error
          action={
            <Button
              variant="outline"
              size="xs"
              onClick={refresh}
              disabled={isValidating}
            >
              Reintentar
            </Button>
          }
        >
          {error.message}{" "}
          {current
            ? "Se conserva la última lectura."
            : "Los datos aparecerán cuando se pueda consultar la fuente."}
        </Notice>
      )}
      {current?.billing === "error" && (
        <Notice error>
          No se ha podido consultar la facturación en Diariamente. Los planes
          aparecerán cuando vuelva a responder.
        </Notice>
      )}
      {project.billing && current?.billing === "unconfigured" && (
        <Notice>
          Configura <code>DIARIAMENTE_API_URL</code> y{" "}
          <code>DIARIAMENTE_ADMIN_API_SECRET</code> para ver y gestionar los
          planes de cada usuario.
        </Notice>
      )}
      <StatRow label={`Registros de ${project.name}`}>
        {PERIODS.map(([period, label]) => (
          <Stat
            key={period}
            label={label}
            loading={!summary && !error}
            value={counts[period] === undefined ? null : formatNumber(counts[period])}
            active={filters.period === period}
            onClick={() =>
              setFilters((previous) => ({ ...previous, period, page: 0 }))
            }
          />
        ))}
      </StatRow>
      <section className="mt-6" aria-busy={isValidating}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            label="Buscar usuarios por nombre o correo"
            placeholder="Buscar por nombre o correo"
          />
          <div className="w-full sm:w-56 lg:hidden">
            <Select
              value={filters.orderBy}
              onValueChange={(value) =>
                setFilters((previous) => ({
                  ...previous,
                  orderBy: value as UsersOrderBy,
                  page: 0,
                }))
              }
            >
              <SelectTrigger aria-label="Ordenar por" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="-created_at">Registro: más recientes</SelectItem>
                <SelectItem value="+created_at">Registro: más antiguos</SelectItem>
                <SelectItem value="-last_sign_in_at">Acceso: más recientes</SelectItem>
                <SelectItem value="+last_sign_in_at">Acceso: más antiguos</SelectItem>
                <SelectItem value="+first_name">Nombre: A a Z</SelectItem>
                <SelectItem value="-first_name">Nombre: Z a A</SelectItem>
                <SelectItem value="+email_address">Correo: A a Z</SelectItem>
                <SelectItem value="-email_address">Correo: Z a A</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {project.billing && (
            <div className="sm:ml-auto">
              <SignupSummaryPanel
                projectId={project.id}
                team={team}
                period={filters.period}
                userId={userId}
              />
            </div>
          )}
        </div>
        <div className="lg:hidden">
          {!current && !error && (
            <div className="space-y-3" role="status" aria-label="Cargando usuarios">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-24 w-full" />
              ))}
            </div>
          )}
          {current &&
            (current.users.length ? (
              <ul
                className="m-0 list-none divide-y border-y p-0"
                aria-label={`Usuarios de ${project.name}`}
              >
                {current.users.map((user) => (
                  <UserCard key={user.id} {...item(user)} />
                ))}
              </ul>
            ) : (
              <p className="small-empty">{emptyMessage}</p>
            ))}
        </div>
        <div
          className="hidden overflow-x-auto lg:block"
          role="region"
          aria-label={`Usuarios de ${project.name}`}
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {sortableColumns.map(({ field, label, sortLabel }) => (
                  <SortableTh
                    key={field}
                    label={label}
                    sortLabel={sortLabel}
                    active={filters.orderBy.slice(1) === field}
                    ascending={filters.orderBy.startsWith("+")}
                    defaultAscending={
                      field === "first_name" || field === "email_address"
                    }
                    onSort={(ascending) =>
                      setFilters((previous) => ({
                        ...previous,
                        page: 0,
                        orderBy: `${ascending ? "+" : "-"}${field}`,
                      }))
                    }
                  />
                ))}
                {project.billing && (
                  <>
                    <th scope="col">Origen del alta</th>
                    <th scope="col">Plan</th>
                    <th scope="col" className="text-right">
                      Acciones
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {!current && !error
                ? Array.from({ length: 8 }, (_, index) => (
                    <tr key={index}>
                      {Array.from({ length: columns }, (_, cell) => (
                        <td key={cell}>
                          <Skeleton className="h-5 w-24" />
                        </td>
                      ))}
                    </tr>
                  ))
                : current?.users.map((user) => (
                    <UserRow key={user.id} {...item(user)} />
                  ))}
              {current && current.users.length === 0 && (
                <tr>
                  <td colSpan={columns} className="small-empty">
                    {emptyMessage}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          label="usuarios"
          page={filters.page}
          total={current?.filteredTotal}
          pageSize={USERS_PAGE_SIZE}
          disabled={isValidating}
          onPageChange={(page) =>
            setFilters((previous) => ({ ...previous, page }))
          }
        />
      </section>
      {current && (
        <p className="mt-3 text-xs text-muted-foreground" role="status">
          Actualizado a las {formatTime(current.fetchedAt)}
        </p>
      )}
    </>
  );
}
