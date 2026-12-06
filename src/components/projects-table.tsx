"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { change, formatNumber } from "@/lib/format";
import { projectStatus } from "@/lib/project-status";
import type { Project } from "@/lib/types";
import { ShareBar } from "./notice";
import { SortableTh } from "./sortable-th";
import { Change } from "./stat";
import { FavoriteButton, Status } from "./status";
import { TablePagination, usePagination } from "./table-pagination";

type SortKey = "name" | "visitors" | "pageviews" | "change";

const VALUES: Record<Exclude<SortKey, "name">, (p: Project) => number | null> = {
  visitors: (p) => p.analytics?.visitors ?? null,
  pageviews: (p) => p.analytics?.pageviews ?? null,
  change: (p) =>
    p.analytics
      ? change(p.analytics.pageviews, p.analytics.previous?.pageviews)
      : null,
};

export function ProjectsTable({
  projects,
  teamSlug,
  limit,
  pageSize = 25,
  resetKey = "",
}: {
  projects: Project[];
  teamSlug: string;
  limit?: number;
  pageSize?: number;
  resetKey?: string;
}) {
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({
    key: "pageviews",
    ascending: false,
  });
  const total = projects.reduce((n, p) => n + (p.analytics?.pageviews ?? 0), 0);
  const sorted = [...projects].sort((a, b) => {
    const byName = a.name.localeCompare(b.name, "es");
    if (sort.key === "name") return sort.ascending ? byName : -byName;
    const [x, y] = [VALUES[sort.key](a), VALUES[sort.key](b)];
    if (x === y) return byName;
    if (x === null) return 1;
    if (y === null) return -1;
    return (x < y ? -1 : 1) * (sort.ascending ? 1 : -1);
  });
  const size = limit ?? pageSize;
  const pagination = usePagination(
    sorted,
    `${resetKey}:${sort.key}:${sort.ascending}`,
    size,
  );
  const header = (key: SortKey, label: string, className?: string) => (
    <SortableTh
      label={label}
      active={sort.key === key}
      ascending={sort.ascending}
      defaultAscending={key === "name"}
      onSort={(ascending) => setSort({ key, ascending })}
      align={key === "name" ? "left" : "right"}
      className={className}
    />
  );
  return (
    <>
      <table>
        <thead>
          <tr>
            <th scope="col" className="w-px pr-0">
              <span className="sr-only">Favorito</span>
            </th>
            {header("name", "Proyecto")}
            {header("visitors", "Visitantes", "hidden sm:table-cell")}
            {header("pageviews", "Páginas vistas")}
            {header("change", "Variación", "hidden md:table-cell")}
            {teamSlug && (
              <th scope="col" className="w-px">
                <span className="sr-only">Vercel</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {pagination.rows.map((p) => {
            const status = projectStatus(p);
            return (
              <tr key={p.id}>
                <td className="w-px py-0 pr-0">
                  <FavoriteButton project={p} />
                </td>
                <td className="w-full max-w-0">
                  <Link href={`/projects/${p.id}`} className="group block">
                    <span className="block truncate font-medium group-hover:text-link">
                      {p.name}
                    </span>
                    <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {p.domain ?? p.framework ?? "Sin dominio"}
                      </span>
                      {status && (
                        <Status tone={status.tone} title={status.detail}>
                          {status.label}
                        </Status>
                      )}
                    </span>
                  </Link>
                </td>
                <td
                  className="hidden text-right sm:table-cell"
                  title={p.analytics ? undefined : "Web Analytics desactivado"}
                >
                  {formatNumber(p.analytics?.visitors)}
                </td>
                <td
                  className="text-right"
                  title={p.analytics ? undefined : "Web Analytics desactivado"}
                >
                  <div className="ml-auto w-20 sm:w-28">
                    <span className="font-medium">
                      {formatNumber(p.analytics?.pageviews)}
                    </span>
                    {p.analytics && (
                      <span className="mt-1.5 block">
                        <ShareBar value={p.analytics.pageviews} total={total} />
                      </span>
                    )}
                  </div>
                </td>
                <td className="hidden text-right md:table-cell">
                  {p.analytics && (
                    <Change
                      current={p.analytics.pageviews}
                      previous={p.analytics.previous?.pageviews}
                    />
                  )}
                </td>
                {teamSlug && (
                  <td className="w-px py-0 pl-0">
                    <a
                      href={`https://vercel.com/${encodeURIComponent(teamSlug)}/${encodeURIComponent(p.name)}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Abrir ${p.name} en Vercel`}
                      title="Abrir en Vercel"
                      className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!limit && (
        <TablePagination
          label="proyectos"
          page={pagination.page}
          total={sorted.length}
          pageSize={size}
          onPageChange={pagination.setPage}
        />
      )}
    </>
  );
}
