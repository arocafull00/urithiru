import { z } from "zod";

export const AREAS = ["captacion", "atencion", "conversion", "servicio", "administracion", "fidelizacion", "equipo"] as const;
export const METRICS = ["tiempo", "embudo", "retencion", "errores", "observacion"] as const;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const text = (max: number) => z.string().trim().min(1).max(max);

export const catalogItemSchema = z.strictObject({
  id: slug,
  area: z.enum(AREAS),
  metric: z.enum(METRICS),
  symptom: text(120),
  keywords: z.array(text(40)).max(12),
  questions: z.tuple([text(200), text(200)]),
  freeAction: text(200),
  options: z.strictObject({ basic: text(200), professional: text(200), premium: text(200) }),
  caseSlugs: z.array(slug).max(3),
  toolSlugs: z.array(slug).max(3),
  legacy: z.strictObject({ branch: z.enum(["Externas", "Internas"]), category: text(60) }),
});

export const catalogSchema = z.strictObject({
  version: z.number().int().positive(),
  items: z.array(catalogItemSchema).min(1),
});

const amount = z.number().nonnegative().max(1_000_000).nullable();
const minutes = z.number().nonnegative().max(10_000).nullable();
const cents = z.number().int().nonnegative().max(100_000_000).nullable();

export const volumeSchema = z.discriminatedUnion("period", [
  z.strictObject({ period: z.literal("month"), amount }),
  z.strictObject({ period: z.literal("week"), amount, activeWeeksPerYear: z.number().int().min(1).max(53).nullable() }),
  z.strictObject({ period: z.literal("day"), amount, activeDaysPerYear: z.number().int().min(1).max(366).nullable() }),
]);

export const timeInputSchema = z.strictObject({
  volume: volumeSchema,
  currentMinutes: minutes,
  futureMinutes: minutes,
  hourlyCostCents: cents,
});

export const economicsInputSchema = z.strictObject({
  avoidedCostCents: cents,
  extraMarginCents: cents,
  recurringCostCents: cents,
  initialCostCents: cents,
});

export const EVIDENCE = ["estimate", "sample", "record"] as const;
export const GROUPS = ["act", "measure", "postpone"] as const;
export const DECISIONS = ["measure", "sample", "proposal", "none"] as const;
export const LEVELS = ["basic", "professional", "premium"] as const;

const field = (max: number) => z.string().max(max);
const isoDate = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]);
const localId = z.string().regex(/^[a-z0-9-]{1,40}$/);

export const opportunitySchema = z.strictObject({
  id: localId,
  catalogId: slug.nullable(),
  area: z.enum(AREAS).nullable(),
  metric: z.enum(METRICS),
  symptom: field(200),
  answers: z.tuple([field(1000), field(1000)]),
  tried: field(1000),
  evidence: z.strictObject({
    source: z.enum(EVIDENCE).nullable(),
    sampleSize: z.number().int().nonnegative().max(100_000).nullable(),
    period: field(80),
  }),
  time: timeInputSchema,
  observation: z.strictObject({ indicator: field(120), current: field(60), target: field(60), reviewDate: isoDate }),
  freeAction: field(300),
  options: z.array(z.strictObject({ level: z.enum(LEVELS), text: field(300), selected: z.boolean(), recommended: z.boolean() })).length(3),
  group: z.enum(GROUPS),
  reason: field(500),
});

export const draftSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    catalogVersion: z.number().int().positive(),
    company: field(120),
    date: isoDate,
    sector: field(80),
    trigger: field(1000),
    goal: z.strictObject({ outcome: field(200), unit: field(60), current: field(60), target: field(60), deadline: field(60) }),
    opportunities: z.array(opportunitySchema).max(12),
    primaryId: localId.nullable(),
    finding: field(500),
    decision: z.strictObject({ kind: z.enum(DECISIONS).nullable(), owner: field(120), dueDate: isoDate }),
    internalNotes: field(4000),
  })
  .superRefine((draft, ctx) => {
    const ids = draft.opportunities.map((opportunity) => opportunity.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Duplicate opportunity id", path: ["opportunities"] });
    if (draft.primaryId !== null && !ids.includes(draft.primaryId)) ctx.addIssue({ code: "custom", message: "Unknown primary", path: ["primaryId"] });
    draft.opportunities.forEach((opportunity, index) => {
      if (opportunity.options.filter((option) => option.recommended).length > 1) {
        ctx.addIssue({ code: "custom", message: "More than one recommended option", path: ["opportunities", index, "options"] });
      }
    });
  });

export type Area = (typeof AREAS)[number];
export type Metric = (typeof METRICS)[number];
export type CatalogItem = z.infer<typeof catalogItemSchema>;
export type Catalog = z.infer<typeof catalogSchema>;
export type Volume = z.infer<typeof volumeSchema>;
export type TimeInput = z.infer<typeof timeInputSchema>;
export type EconomicsInput = z.infer<typeof economicsInputSchema>;
export type Opportunity = z.infer<typeof opportunitySchema>;
export type Draft = z.infer<typeof draftSchema>;
export type Evidence = (typeof EVIDENCE)[number];
export type Group = (typeof GROUPS)[number];
export type Decision = (typeof DECISIONS)[number];
export type Level = (typeof LEVELS)[number];
