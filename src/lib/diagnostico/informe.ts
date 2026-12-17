import { timeImpact } from "./impacto";
import { formatDuration, formatEuros } from "./formato";
import { DECISION_LABELS, EVIDENCE_LABELS, LEVEL_LABELS, WARNING_LABELS } from "./etiquetas";
import type { Draft, Opportunity } from "./schemas";

export type ReportLink = { label: string; href: string };

export type ReportContext = {
  catalog: Readonly<Record<string, { caseSlugs: readonly string[]; toolSlugs: readonly string[] }>>;
  cases: Readonly<Record<string, ReportLink>>;
  tools: Readonly<Record<string, ReportLink>>;
};

export type ReportImpact =
  | { kind: "time"; current: string | null; residual: string | null; freed: string | null; capacityValue: string | null; warnings: string[] }
  | { kind: "indicator"; indicator: string; current: string; target: string; reviewDate: string | null };

export type ReportOpportunity = {
  symptom: string;
  certainty: string;
  impact: ReportImpact;
  freeAction: string;
  tool: ReportLink | null;
  options: { level: string; text: string; recommended: boolean }[];
};

export type ClientReport = {
  company: string;
  date: string | null;
  goal: { outcome: string; from: string; to: string; unit: string; deadline: string };
  finding: string;
  primary: ReportOpportunity | null;
  others: ReportOpportunity[];
  relatedCase: ReportLink | null;
  nextStep: { decision: string; owner: string; dueDate: string | null } | null;
};

const longDate = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" });

function formatDate(value: string): string | null {
  return value ? longDate.format(new Date(`${value}T00:00:00Z`)) : null;
}

function certainty(opportunity: Opportunity): string {
  const { source, sampleSize, period } = opportunity.evidence;
  if (!source) return "Sin medir";
  const parts = [EVIDENCE_LABELS[source]];
  if (source === "sample" && sampleSize !== null) parts[0] += ` de ${sampleSize}`;
  if (period.trim()) parts.push(period.trim());
  return parts.join(" · ");
}

function impact(opportunity: Opportunity): ReportImpact {
  if (opportunity.metric !== "tiempo") {
    const { indicator, current, target, reviewDate } = opportunity.observation;
    return { kind: "indicator", indicator: indicator.trim(), current: current.trim(), target: target.trim(), reviewDate: formatDate(reviewDate) };
  }
  const result = timeImpact(opportunity.time);
  const perMonth = (minutes: number | null) => (minutes === null ? null : `${formatDuration(minutes)} al mes`);
  return {
    kind: "time",
    current: perMonth(result.currentMinutes),
    residual: perMonth(result.residualMinutes),
    freed: perMonth(result.freedMinutes),
    capacityValue: result.capacityValueCents === null ? null : `${formatEuros(result.capacityValueCents)} al mes`,
    warnings: result.warnings.map((warning) => WARNING_LABELS[warning]),
  };
}

function project(opportunity: Opportunity, context: ReportContext): ReportOpportunity {
  const refs = opportunity.catalogId ? context.catalog[opportunity.catalogId] : undefined;
  const toolSlug = refs?.toolSlugs.find((slug) => context.tools[slug]);
  return {
    symptom: opportunity.symptom.trim(),
    certainty: certainty(opportunity),
    impact: impact(opportunity),
    freeAction: opportunity.freeAction.trim(),
    tool: toolSlug ? context.tools[toolSlug] : null,
    options: opportunity.options
      .filter((option) => option.selected && option.text.trim())
      .map((option) => ({ level: LEVEL_LABELS[option.level], text: option.text.trim(), recommended: option.recommended })),
  };
}

const GROUP_ORDER = { act: 0, measure: 1, postpone: 2 } as const;

export function toClientReport(draft: Draft, context: ReportContext): ClientReport {
  const primary = draft.opportunities.find((opportunity) => opportunity.id === draft.primaryId) ?? null;
  const others = draft.opportunities
    .filter((opportunity) => opportunity !== primary && opportunity.group !== "postpone" && opportunity.symptom.trim())
    .sort((a, b) => GROUP_ORDER[a.group] - GROUP_ORDER[b.group])
    .slice(0, 2);
  const caseSlug = primary?.catalogId ? context.catalog[primary.catalogId]?.caseSlugs.find((slug) => context.cases[slug]) : undefined;
  const { kind, owner, dueDate } = draft.decision;
  return {
    company: draft.company.trim(),
    date: formatDate(draft.date),
    goal: {
      outcome: draft.goal.outcome.trim(),
      from: draft.goal.current.trim(),
      to: draft.goal.target.trim(),
      unit: draft.goal.unit.trim(),
      deadline: draft.goal.deadline.trim(),
    },
    finding: draft.finding.trim(),
    primary: primary ? project(primary, context) : null,
    others: others.map((opportunity) => project(opportunity, context)),
    relatedCase: caseSlug ? context.cases[caseSlug] : null,
    nextStep: kind ? { decision: DECISION_LABELS[kind], owner: kind === "none" ? "" : owner.trim(), dueDate: kind === "none" ? null : formatDate(dueDate) } : null,
  };
}
