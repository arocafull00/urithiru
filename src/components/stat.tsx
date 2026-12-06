import { change, formatChange, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Skeleton } from "./ui/skeleton";

export function Change({
  current,
  previous,
  className,
}: {
  current: number;
  previous: number | null | undefined;
  className?: string;
}) {
  const value = change(current, previous);
  if (value === null) return null;
  const rounded = value === Infinity ? 1 : Math.round(value);
  return (
    <span
      className={cn(
        "text-xs font-medium tabular-nums",
        rounded > 0
          ? "text-ok"
          : rounded < 0
            ? "text-danger"
            : "text-muted-foreground",
        className,
      )}
      title="Frente al periodo anterior"
    >
      {formatChange(value)}
      <span className="sr-only"> frente al periodo anterior</span>
    </span>
  );
}

export function StatRow({
  children,
  label,
  className,
}: {
  children: React.ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "grid grid-cols-2 gap-x-6 gap-y-5 border-y py-5 lg:grid-cols-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  previous,
  basis,
  hint,
  detail,
  loading = false,
  active,
  onClick,
}: {
  label: string;
  value: number | string | null | undefined;
  previous?: number | null;
  basis?: number;
  hint?: string;
  detail?: string;
  loading?: boolean;
  active?: boolean;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span
        className={cn(
          "block text-sm text-muted-foreground",
          hint && "underline decoration-dotted underline-offset-4",
        )}
        title={hint}
      >
        {label}
      </span>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-20" />
      ) : (
        <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <strong className="text-[28px] leading-9 font-semibold tracking-tight tabular-nums">
            {typeof value === "string" ? value : formatNumber(value)}
          </strong>
          {typeof value === "number" && (
            <Change current={basis ?? value} previous={previous} />
          )}
          {detail && (
            <span className="text-xs text-muted-foreground">{detail}</span>
          )}
        </span>
      )}
    </>
  );
  if (!onClick) return <div className="min-w-0">{body}</div>;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "-mx-3 -my-2 min-w-0 rounded-lg px-3 py-2 text-left hover:bg-muted",
        active && "bg-primary-soft hover:bg-primary-soft",
      )}
    >
      {body}
    </button>
  );
}
