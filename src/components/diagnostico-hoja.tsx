import type { ClientReport, ReportImpact } from "@/lib/diagnostico/informe";
import { cn } from "@/lib/utils";

const host = (href: string) => href.replace(/^https:\/\//, "");

function Section({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("break-inside-avoid", className)}>
      <h3 className="mb-1.5 text-[11px] font-bold tracking-[0.08em] text-neutral-500 uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Stats({ rows }: { rows: [string, string | null][] }) {
  const visible = rows.filter((row): row is [string, string] => Boolean(row[1]));
  if (!visible.length) return null;
  return (
    <dl className="mt-3 grid border-y border-neutral-200" style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}>
      {visible.map(([label, value], index) => (
        <div key={label} className={index ? "border-l border-neutral-200 py-2.5 pl-3" : "py-2.5"}>
          <dt className="text-[11px] text-neutral-500">{label}</dt>
          <dd className="mt-0.5 text-[17px] font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Impact({ impact }: { impact: ReportImpact }) {
  if (impact.kind === "indicator") {
    const rows: [string, string | null][] = [["Indicador", impact.indicator], ["Ahora", impact.current], ["Meta", impact.target], ["Revisión", impact.reviewDate]];
    return rows.some(([, value]) => value) ? <Stats rows={rows} /> : <p>Sin medir todavía.</p>;
  }
  return (
    <>
      <Stats rows={[["Trabajo actual", impact.current], ["Tiempo recuperable", impact.freed], ["Valor de esas horas", impact.capacityValue]]} />
      {impact.capacityValue && (
        <p className="mt-1.5 text-xs text-neutral-500">
          Es el coste de esas horas al precio indicado. Solo se convierte en ahorro si se dedican a otro trabajo o evitan un gasto.
        </p>
      )}
      {impact.warnings.length > 0 && <p className="mt-1.5 text-xs text-neutral-500">Pendiente: {impact.warnings.join(" · ")}.</p>}
    </>
  );
}

function shortImpact(impact: ReportImpact) {
  if (impact.kind === "indicator") return [impact.indicator, impact.current && impact.target ? `${impact.current} → ${impact.target}` : ""].filter(Boolean).join(": ") || "Sin medir todavía";
  return impact.freed ? `Tiempo recuperable: ${impact.freed}` : impact.warnings.join(" · ") || "Sin cifras";
}

export function ClientSheet({ report, className }: { report: ClientReport; className?: string }) {
  const { goal, primary, nextStep } = report;
  const goalLine = [goal.from && goal.to ? `De ${goal.from} a ${goal.to}` : goal.to ? `Meta: ${goal.to}` : "", goal.unit, goal.deadline].filter(Boolean).join(" · ");
  const nextLine = nextStep && [nextStep.decision, nextStep.owner && `Responsable: ${nextStep.owner}`, nextStep.dueDate && `Antes del ${nextStep.dueDate}`].filter(Boolean).join(" · ");
  return (
    <article
      className={cn(
        "mx-auto grid w-full max-w-[210mm] gap-6 border border-neutral-200 bg-white px-5 py-6 text-sm leading-relaxed text-neutral-900 sm:px-[16mm] sm:py-[18mm] print:max-w-none print:border-0 print:p-0",
        className,
      )}
    >
      <header className="border-b-2 border-neutral-900 pb-3.5">
        <p className="text-[11px] tracking-[0.08em] text-neutral-500 uppercase">Diagnóstico de negocio</p>
        <h2 className="mt-1.5 text-3xl font-semibold tracking-tight wrap-anywhere">{report.company || "Sin nombre"}</h2>
        {report.date && <p className="mt-1 text-neutral-500">{report.date}</p>}
      </header>

      {(goal.outcome || goalLine) && (
        <Section title="Objetivo">
          {goal.outcome && <p className="text-base font-semibold">{goal.outcome}</p>}
          {goalLine && <p>{goalLine}</p>}
        </Section>
      )}

      {report.finding && (
        <Section title="Lo que hemos visto">
          <p className="text-base font-semibold">{report.finding}</p>
        </Section>
      )}

      <Section title="Principal limitación">
        {primary ? (
          <>
            <p className="text-base font-semibold">{primary.symptom}</p>
            <p className="mt-1 text-xs text-neutral-500">Certeza: {primary.certainty}</p>
            <Impact impact={primary.impact} />
          </>
        ) : (
          <p>Pendiente de confirmar.</p>
        )}
      </Section>

      {primary?.freeAction && (
        <Section title="Primer cambio, sin coste">
          <p>{primary.freeAction}</p>
          {primary.tool && <p className="mt-1 text-xs text-neutral-500">Herramienta gratuita: {primary.tool.label} ({host(primary.tool.href)})</p>}
        </Section>
      )}

      {primary && primary.options.length > 0 && (
        <Section title="Opciones">
          <ul className="grid gap-2">
            {primary.options.map((option) => (
              <li key={option.level} className="grid gap-0.5 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-3">
                <strong>{option.recommended ? `${option.level} · Recomendada` : option.level}</strong>
                <span>{option.text}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {nextLine && (
        <Section title="Siguiente paso">
          <p className="text-base font-semibold">{nextLine}</p>
        </Section>
      )}

      {report.relatedCase && (
        <Section title="Caso relacionado">
          <p>{report.relatedCase.label}</p>
          <p className="mt-1 text-xs text-neutral-500">{host(report.relatedCase.href)}</p>
        </Section>
      )}

      {report.others.length > 0 && (
        <Section title="Otras oportunidades" className="border-t border-neutral-200 pt-4">
          <div className="grid gap-3.5">
            {report.others.map((other) => (
              <div key={other.symptom}>
                <p className="text-base font-semibold">{other.symptom}</p>
                <p>{shortImpact(other.impact)}</p>
                {other.freeAction && <p>Primer cambio: {other.freeAction}</p>}
              </div>
            ))}
          </div>
        </Section>
      )}

      <footer className="border-t border-neutral-200 pt-2.5 text-[11px] text-neutral-500">Adrián Rocafull · adrianrocafulldev.es</footer>
    </article>
  );
}
