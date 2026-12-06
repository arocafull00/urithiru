"use client";
import { Star } from "lucide-react";
import type { Tone } from "@/lib/project-status";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDashboard } from "@/stores/dashboard";

const TONES: Record<Tone, [string, string]> = {
  danger: ["bg-destructive", "text-danger"],
  warn: ["bg-warn-fill", "text-warn"],
  ok: ["bg-ok", "text-ok"],
  muted: ["bg-input", "text-muted-foreground"],
};

export function Status({
  tone,
  children,
  title,
  className,
}: {
  tone: Tone;
  children: React.ReactNode;
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap",
        TONES[tone][1],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", TONES[tone][0])}
      />
      {children}
    </span>
  );
}

export function FavoriteButton({
  project,
  className,
}: {
  project: Pick<Project, "id" | "name">;
  className?: string;
}) {
  const favorite = useDashboard((state) => state.favorites.includes(project.id));
  return (
    <button
      type="button"
      aria-label={`${favorite ? "Quitar de" : "Añadir a"} favoritos: ${project.name}`}
      aria-pressed={favorite}
      onClick={() => useDashboard.getState().favorite(project.id)}
      className={cn(
        "flex size-8 items-center justify-center rounded-lg hover:bg-secondary",
        favorite
          ? "text-warn-fill"
          : "text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      <Star size={16} fill={favorite ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}
