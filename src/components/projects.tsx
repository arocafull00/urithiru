"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { useDashboardData } from "@/hooks/use-dashboard-data";
import { useDashboard } from "@/stores/dashboard";
import { Notice } from "./notice";
import { ConnectionEmpty } from "./overview";
import { PageHeader, PeriodSwitch, RefreshButton } from "./page-header";
import { ProjectsTable } from "./projects-table";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Skeleton } from "./ui/skeleton";

export function SearchInput({
  value,
  onChange,
  label,
  placeholder,
  className = "sm:w-72",
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={`relative w-full ${className}`}>
      <Search
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pl-9"
      />
    </div>
  );
}

export function Projects() {
  const { data, error, session } = useDashboardData();
  const favorites = useDashboard((state) => state.favorites);
  const [search, setSearch] = useState("");
  const [onlyActive, setOnlyActive] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const term = search.trim().toLowerCase();
  const rows = (data?.projects ?? []).filter(
    (p) =>
      (!onlyFavorites || favorites.includes(p.id)) &&
      (!onlyActive || (p.analytics?.pageviews ?? 0) > 0) &&
      `${p.name} ${p.domain ?? ""}`.toLowerCase().includes(term),
  );
  return (
    <>
      <PageHeader title="Proyectos">
        {session.vercel && (
          <>
            <PeriodSwitch />
            <RefreshButton updatedAt={data?.fetchedAt} />
          </>
        )}
      </PageHeader>
      {!session.vercel ? (
        <ConnectionEmpty />
      ) : (
        <>
          {error && (
            <Notice error>
              {error.message}.{" "}
              {data
                ? "Se conserva la última lectura."
                : "No se han podido cargar los proyectos."}
            </Notice>
          )}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              label="Buscar proyecto"
              placeholder="Buscar por nombre o dominio"
            />
            <Button
              variant={onlyActive ? "secondary" : "outline"}
              size="sm"
              aria-pressed={onlyActive}
              onClick={() => setOnlyActive(!onlyActive)}
            >
              Con tráfico
            </Button>
            <Button
              variant={onlyFavorites ? "secondary" : "outline"}
              size="sm"
              aria-pressed={onlyFavorites}
              onClick={() => setOnlyFavorites(!onlyFavorites)}
            >
              Favoritos
            </Button>
          </div>
          {!data ? (
            !error && <Skeleton className="h-96 w-full" />
          ) : rows.length ? (
            <ProjectsTable
              projects={rows}
              teamSlug={data.teamSlug}
              resetKey={`${data.teamId}:${term}:${onlyActive}:${onlyFavorites}`}
            />
          ) : (
            <p className="small-empty">
              {data.projects.length
                ? "Ningún proyecto coincide con estos filtros."
                : "Este equipo todavía no tiene proyectos."}
            </p>
          )}
        </>
      )}
    </>
  );
}
