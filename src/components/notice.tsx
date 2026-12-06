import { cn } from "@/lib/utils";

export function Notice({
  children,
  error = false,
  action,
  className,
}: {
  children: React.ReactNode;
  error?: boolean;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={error ? "alert" : "status"}
      className={cn("notice", error && "notice-error", className)}
    >
      <div className="min-w-0">{children}</div>
      {action}
    </div>
  );
}

export function ShareBar({ value, total }: { value: number; total: number }) {
  return (
    <span
      aria-hidden="true"
      className="block h-1 overflow-hidden rounded-full bg-secondary"
    >
      <span
        className="block h-full rounded-full bg-primary"
        style={{ width: `${total ? Math.min((value / total) * 100, 100) : 0}%` }}
      />
    </span>
  );
}

export function Methodology({
  children,
  source,
}: {
  children: React.ReactNode;
  source?: string;
}) {
  return (
    <details className="mt-6 text-xs text-muted-foreground">
      <summary className="w-fit rounded-sm py-1 hover:text-foreground">
        {source ? `Fuente: ${source} · cómo se mide` : "Cómo se mide"}
      </summary>
      <div className="mt-1 max-w-[75ch] space-y-1.5 pb-1">{children}</div>
    </details>
  );
}
