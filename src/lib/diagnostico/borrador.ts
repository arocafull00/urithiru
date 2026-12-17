import { LEVELS, type CatalogItem, type Draft, type Opportunity } from "./schemas";

export function emptyDraft(catalogVersion: number, today: string): Draft {
  return {
    schemaVersion: 1,
    catalogVersion,
    company: "",
    date: today,
    sector: "",
    trigger: "",
    goal: { outcome: "", unit: "", current: "", target: "", deadline: "" },
    opportunities: [],
    primaryId: null,
    finding: "",
    decision: { kind: null, owner: "", dueDate: "" },
    internalNotes: "",
  };
}

function baseOpportunity(id: string): Opportunity {
  return {
    id,
    catalogId: null,
    area: null,
    metric: "tiempo",
    symptom: "",
    answers: ["", ""],
    tried: "",
    evidence: { source: null, sampleSize: null, period: "" },
    time: { volume: { period: "month", amount: null }, currentMinutes: null, futureMinutes: null, hourlyCostCents: null },
    observation: { indicator: "", current: "", target: "", reviewDate: "" },
    freeAction: "",
    options: LEVELS.map((level) => ({ level, text: "", selected: false, recommended: false })),
    group: "measure",
    reason: "",
  };
}

export function opportunityFromCatalog(item: CatalogItem, id: string): Opportunity {
  return {
    ...baseOpportunity(id),
    catalogId: item.id,
    area: item.area,
    metric: item.metric,
    symptom: item.symptom,
    freeAction: item.freeAction,
    options: LEVELS.map((level) => ({ level, text: item.options[level], selected: false, recommended: false })),
  };
}

export function customOpportunity(symptom: string, id: string): Opportunity {
  return { ...baseOpportunity(id), symptom: symptom.trim().slice(0, 200) };
}
