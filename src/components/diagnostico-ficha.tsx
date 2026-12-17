"use client";
import { AREA_LABELS, EVIDENCE_LABELS, GROUP_LABELS, LEVEL_LABELS, WARNING_LABELS } from "@/lib/diagnostico/etiquetas";
import { formatDuration, formatEuros } from "@/lib/diagnostico/formato";
import { timeImpact } from "@/lib/diagnostico/impacto";
import { TOOL_LINKS } from "@/lib/diagnostico/enlaces";
import { GROUPS, type CatalogItem, type Evidence, type Opportunity, type Volume } from "@/lib/diagnostico/schemas";
import { Check, NumberField, SelectField, TextArea, TextField } from "./diagnostico-campos";
import { SegmentedControl } from "./segmented-control";
import { Button } from "./ui/button";

const CUSTOM_QUESTIONS = ["¿Qué ocurre, en qué punto y quién interviene?", "¿Qué lo provoca, según el equipo?"] as const;
const GROUP_OPTIONS = GROUPS.map((group) => [group, GROUP_LABELS[group]] as const);
const SOURCE_OPTIONS = [["", "Sin medir"], ...Object.entries(EVIDENCE_LABELS)] as [Evidence | "", string][];
const PERIOD_OPTIONS = [["month", "Mes"], ["week", "Semana"], ["day", "Día"]] as const;
const METRIC_OPTIONS = [["tiempo", "Horas de trabajo"], ["observacion", "Indicador y meta"]] as const;

export function shortImpact(opportunity: Opportunity): string {
  if (opportunity.metric === "tiempo") {
    const freed = timeImpact(opportunity.time).freedMinutes;
    return freed === null ? "Sin cifras" : `${formatDuration(freed)} al mes`;
  }
  const { indicator, current, target } = opportunity.observation;
  if (!current && !target) return "Sin medir";
  return `${indicator ? `${indicator}: ` : ""}${current || "?"} → ${target || "?"}`;
}

function nextVolume(volume: Volume, period: Volume["period"]): Volume {
  if (period === "month") return { period, amount: volume.amount };
  if (period === "week") return { period, amount: volume.amount, activeWeeksPerYear: null };
  return { period, amount: volume.amount, activeDaysPerYear: null };
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold">{title}</h4>
      {children}
    </div>
  );
}

function TimeImpact({ opportunity, change }: { opportunity: Opportunity; change: (fn: (draft: Opportunity) => void) => void }) {
  const { volume, currentMinutes, futureMinutes, hourlyCostCents } = opportunity.time;
  const result = timeImpact(opportunity.time);
  const month = (minutes: number | null) => (minutes === null ? "—" : `${formatDuration(minutes)} al mes`);
  const outputs = [
    ["Trabajo actual", month(result.currentMinutes)],
    ["Trabajo residual", month(result.residualMinutes)],
    ["Tiempo recuperado", month(result.freedMinutes)],
    ["Valor de esas horas", result.capacityValueCents === null ? "—" : `${formatEuros(result.capacityValueCents)} al mes`],
  ];
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <NumberField label="Volumen" value={volume.amount} max={1_000_000} onChange={(value) => change((op) => { op.time.volume.amount = value; })} />
        <SelectField label="Cada" value={volume.period} options={PERIOD_OPTIONS} onChange={(period) => change((op) => { op.time.volume = nextVolume(op.time.volume, period); })} />
        {volume.period === "week" && (
          <NumberField key="weeks" label="Semanas activas al año" kind="integer" min={1} max={53} value={volume.activeWeeksPerYear}
            onChange={(value) => change((op) => { if (op.time.volume.period === "week") op.time.volume.activeWeeksPerYear = value; })} />
        )}
        {volume.period === "day" && (
          <NumberField key="days" label="Días activos al año" kind="integer" min={1} max={366} value={volume.activeDaysPerYear}
            onChange={(value) => change((op) => { if (op.time.volume.period === "day") op.time.volume.activeDaysPerYear = value; })} />
        )}
        <NumberField label="Minutos por unidad ahora" value={currentMinutes} max={10_000} onChange={(value) => change((op) => { op.time.currentMinutes = value; })} />
        <NumberField label="Minutos tras el cambio" value={futureMinutes} max={10_000} onChange={(value) => change((op) => { op.time.futureMinutes = value; })} />
        <NumberField label="Coste por hora (€)" kind="euros" value={hourlyCostCents} max={1_000_000} onChange={(value) => change((op) => { op.time.hourlyCostCents = value; })} />
      </div>
      <dl className="grid grid-cols-2 border-y sm:grid-cols-4">
        {outputs.map(([label, value], index) => (
          <div key={label} className={index ? "py-3 pl-4 sm:border-l [&:nth-child(3)]:pl-0 sm:[&:nth-child(3)]:pl-4" : "py-3"}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {result.warnings.length > 0 && (
        <p className="text-sm text-[var(--warn)]">{result.warnings.map((warning) => WARNING_LABELS[warning]).join(" · ")}</p>
      )}
    </>
  );
}

export function OpportunityCard({
  opportunity, item, primary, change, onPrimary, onRemove,
}: {
  opportunity: Opportunity;
  item: CatalogItem | undefined;
  primary: boolean;
  change: (fn: (draft: Opportunity) => void) => void;
  onPrimary: (checked: boolean) => void;
  onRemove: () => void;
}) {
  const questions = item?.questions ?? CUSTOM_QUESTIONS;
  const tools = (item?.toolSlugs ?? []).map((slug) => TOOL_LINKS[slug]).filter(Boolean);
  const { observation, evidence } = opportunity;
  return (
    <article id={`problema-${opportunity.id}`} className="panel panel-padding scroll-mt-6 space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b pb-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{opportunity.area ? AREA_LABELS[opportunity.area] : "Problema propio"}</p>
          <h3 className="mt-0.5 text-lg font-semibold wrap-anywhere">{opportunity.symptom.trim() || "Sin título"}</h3>
          <p className="mt-1 text-sm font-semibold text-[var(--ok)] tabular-nums">{shortImpact(opportunity)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Check label="Prioridad principal" checked={primary} onChange={onPrimary} />
          <Button variant="outline" size="sm" onClick={onRemove}>Quitar</Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <TextField label="Síntoma" value={opportunity.symptom} maxLength={200} onChange={(value) => change((op) => { op.symptom = value; })} />
        <SegmentedControl label="Lista" value={opportunity.group} options={GROUP_OPTIONS} onChange={(group) => change((op) => { op.group = group; })} />
      </div>

      <Block title="Causa">
        <TextArea label={questions[0]} value={opportunity.answers[0]} maxLength={1000} onChange={(value) => change((op) => { op.answers[0] = value; })} />
        <TextArea label={questions[1]} value={opportunity.answers[1]} maxLength={1000} onChange={(value) => change((op) => { op.answers[1] = value; })} />
        <TextArea label="¿Qué habéis probado y por qué no funcionó?" value={opportunity.tried} maxLength={1000} onChange={(value) => change((op) => { op.tried = value; })} />
      </Block>

      <Block title="Prueba">
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField label="Origen del dato" value={evidence.source ?? ""} options={SOURCE_OPTIONS}
            onChange={(source) => change((op) => { op.evidence.source = source || null; })} />
          <NumberField label="Tamaño de la muestra" kind="integer" value={evidence.sampleSize} max={100_000}
            onChange={(value) => change((op) => { op.evidence.sampleSize = value; })} />
          <TextField label="Periodo" value={evidence.period} maxLength={80} placeholder="noviembre" onChange={(value) => change((op) => { op.evidence.period = value; })} />
        </div>
      </Block>

      <Block title="Impacto">
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField label="Cómo medirlo" value={opportunity.metric === "tiempo" ? "tiempo" : "observacion"} options={METRIC_OPTIONS}
            onChange={(metric) => change((op) => { op.metric = metric; })} />
        </div>
        {opportunity.metric === "tiempo" ? <TimeImpact opportunity={opportunity} change={change} /> : (
          <div className="grid gap-3 sm:grid-cols-4">
            <TextField label="Indicador" value={observation.indicator} maxLength={120} onChange={(value) => change((op) => { op.observation.indicator = value; })} />
            <TextField label="Ahora" value={observation.current} maxLength={60} onChange={(value) => change((op) => { op.observation.current = value; })} />
            <TextField label="Meta" value={observation.target} maxLength={60} onChange={(value) => change((op) => { op.observation.target = value; })} />
            <TextField label="Revisar el" type="date" value={observation.reviewDate} onChange={(value) => change((op) => { op.observation.reviewDate = value; })} />
          </div>
        )}
      </Block>

      <Block title="Intervención">
        <TextArea label="Primer cambio gratuito" value={opportunity.freeAction} maxLength={300} onChange={(value) => change((op) => { op.freeAction = value; })} />
        {tools.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Herramienta gratuita:{" "}
            {tools.map((tool, index) => (
              <span key={tool.href}>{index > 0 && ", "}<a className="link" href={tool.href} target="_blank" rel="noopener">{tool.label}</a></span>
            ))}
          </p>
        )}
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Posibles servicios</legend>
          {opportunity.options.map((option, index) => (
            <div key={option.level} className="grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center sm:gap-3">
              <Check label={LEVEL_LABELS[option.level]} checked={option.selected}
                onChange={(checked) => change((op) => {
                  op.options[index].selected = checked;
                  if (!checked) op.options[index].recommended = false;
                })} />
              <input value={option.text} maxLength={300} aria-label={`Texto ${LEVEL_LABELS[option.level]}`} autoComplete="off"
                onChange={(event) => change((op) => { op.options[index].text = event.target.value; })}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm dark:bg-input/30" />
              <Check label="Recomendada" checked={option.recommended}
                onChange={(checked) => change((op) => {
                  op.options.forEach((other, otherIndex) => { other.recommended = checked && otherIndex === index; });
                  if (checked) op.options[index].selected = true;
                })} />
            </div>
          ))}
        </fieldset>
      </Block>

      <TextField label="Razón del orden (interna)" value={opportunity.reason} maxLength={500} onChange={(value) => change((op) => { op.reason = value; })} />
    </article>
  );
}
