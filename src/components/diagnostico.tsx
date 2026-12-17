"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import rawCatalog from "@/lib/diagnostico/catalogo.json";
import { customOpportunity, emptyDraft, opportunityFromCatalog } from "@/lib/diagnostico/borrador";
import { searchCatalog } from "@/lib/diagnostico/busqueda";
import { parseCatalog } from "@/lib/diagnostico/catalogo";
import { CASE_LINKS, TOOL_LINKS } from "@/lib/diagnostico/enlaces";
import { AREA_LABELS, DECISION_LABELS, GROUP_LABELS } from "@/lib/diagnostico/etiquetas";
import { toClientReport, type ReportContext } from "@/lib/diagnostico/informe";
import { AREAS, DECISIONS, draftSchema, type Area, type Decision, type Draft, type Opportunity } from "@/lib/diagnostico/schemas";
import { cn } from "@/lib/utils";
import { Field, TextArea, TextField } from "./diagnostico-campos";
import { OpportunityCard, shortImpact } from "./diagnostico-ficha";
import { ClientSheet } from "./diagnostico-hoja";
import { PageHeader } from "./page-header";
import { SegmentedControl } from "./segmented-control";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const catalog = parseCatalog(rawCatalog, { cases: Object.keys(CASE_LINKS), tools: Object.keys(TOOL_LINKS) });
const catalogById = new Map(catalog.items.map((item) => [item.id, item]));
const reportContext: ReportContext = {
  catalog: Object.fromEntries(catalog.items.map((item) => [item.id, { caseSlugs: item.caseSlugs, toolSlugs: item.toolSlugs }])),
  cases: CASE_LINKS,
  tools: TOOL_LINKS,
};
const DECISION_OPTIONS = DECISIONS.map((decision) => [decision, DECISION_LABELS[decision]] as const);
const MAX_PROBLEMS = 12;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });

function fileName(draft: Draft) {
  const name = (draft.company || "sin-nombre").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `diagnostico-${name || "sin-nombre"}-${draft.date || today()}.json`;
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="text-xl font-semibold tracking-tight">{children}</h2>;
}

export default function Diagnostico() {
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(catalog.version, today()));
  const [revision, setRevision] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<Area | null>(null);
  const focusId = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const edit = useCallback((fn: (draft: Draft) => void) => {
    setDraft((previous) => {
      const next = structuredClone(previous);
      fn(next);
      return next;
    });
    setDirty(true);
  }, []);

  const report = useMemo(() => toClientReport(draft, reportContext), [draft]);
  const added = new Set(draft.opportunities.map((opportunity) => opportunity.catalogId));
  const results = query.trim() ? searchCatalog(catalog.items, query) : area ? catalog.items.filter((item) => item.area === area) : [];
  const primary = draft.opportunities.find((opportunity) => opportunity.id === draft.primaryId);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const id = focusId.current;
    if (!id) return;
    focusId.current = null;
    const card = document.getElementById(`problema-${id}`);
    card?.scrollIntoView({ behavior: "smooth", block: "start" });
    card?.querySelector<HTMLElement>("textarea, input")?.focus({ preventScroll: true });
  }, [draft]);

  function add(opportunity: Opportunity) {
    if (draft.opportunities.length >= MAX_PROBLEMS) {
      toast.error(`Máximo ${MAX_PROBLEMS} problemas por diagnóstico.`);
      return;
    }
    edit((next) => { next.opportunities.push(opportunity); });
    setQuery("");
    focusId.current = opportunity.id;
  }

  function addFirstResult() {
    const first = results.find((item) => !added.has(item.id));
    if (first) add(opportunityFromCatalog(first, crypto.randomUUID()));
    else if (query.trim()) add(customOpportunity(query, crypto.randomUUID()));
  }

  function replace(next: Draft) {
    setDraft(next);
    setRevision((value) => value + 1);
    setDirty(false);
    setSheet(false);
  }

  function startNew() {
    if (dirty && !confirm("Hay cambios sin descargar. ¿Empezar un diagnóstico nuevo?")) return;
    replace(emptyDraft(catalog.version, today()));
  }

  function download() {
    const parsed = draftSchema.safeParse(draft);
    if (!parsed.success) {
      toast.error("Hay datos fuera de rango. Revisa los campos marcados en rojo.");
      return;
    }
    const href = URL.createObjectURL(new Blob([JSON.stringify(parsed.data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = href;
    link.download = fileName(parsed.data);
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    setDirty(false);
    toast.success("Archivo descargado.");
  }

  async function open(file: File) {
    if (dirty && !confirm("Hay cambios sin descargar. ¿Abrir otro diagnóstico?")) return;
    try {
      const parsed = draftSchema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) throw new Error("invalid");
      replace(parsed.data);
      toast.success(parsed.data.catalogVersion === catalog.version ? "Diagnóstico abierto." : "Diagnóstico abierto. Se creó con otra versión del catálogo.");
    } catch {
      toast.error("El archivo no es un diagnóstico válido.");
    }
  }

  function remove(id: string) {
    if (!confirm("¿Quitar este problema del diagnóstico?")) return;
    edit((next) => {
      next.opportunities = next.opportunities.filter((opportunity) => opportunity.id !== id);
      if (next.primaryId === id) next.primaryId = null;
    });
  }

  const { goal } = draft;
  const range = [goal.current && goal.target ? `${goal.current} → ${goal.target}` : goal.target, goal.unit, goal.deadline].filter(Boolean).join(" · ");

  return (
    <>
      <div className="print:hidden">
        <PageHeader title={sheet ? "Hoja del cliente" : "Diagnóstico"}>
          {sheet ? (
            <>
              <Button variant="outline" onClick={() => setSheet(false)}>Volver al editor</Button>
              <Button onClick={() => window.print()}>Imprimir o guardar PDF</Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={startNew}>Nuevo</Button>
              <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>Abrir archivo</Button>
              <Button variant="outline" size="sm" onClick={download}>Descargar archivo</Button>
              <input ref={fileInput} type="file" accept="application/json,.json" hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void open(file);
                }} />
            </>
          )}
        </PageHeader>
      </div>

      <div key={revision} className={cn("grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start print:hidden", sheet && "hidden")}>
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="dx-objetivo" className="space-y-4">
            <SectionTitle id="dx-objetivo">Objetivo</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField label="Empresa o alias" value={draft.company} maxLength={120} onChange={(value) => edit((next) => { next.company = value; })} />
              <TextField label="Fecha" type="date" value={draft.date} onChange={(value) => edit((next) => { next.date = value; })} />
              <Field label="Sector">
                <Input value={draft.sector} maxLength={80} list="dx-sectores" autoComplete="off" onChange={(event) => edit((next) => { next.sector = event.target.value; })} />
              </Field>
              <datalist id="dx-sectores">
                {["Asesoría", "Instaladora", "Clínica", "Academia"].map((sector) => <option key={sector} value={sector} />)}
              </datalist>
            </div>
            <TextArea label="¿Qué ha pasado para que quieras resolverlo ahora?" value={draft.trigger} maxLength={1000} onChange={(value) => edit((next) => { next.trigger = value; })} />
            <div className="grid gap-4 sm:grid-cols-4">
              <TextField className="sm:col-span-4" label="Resultado que quiere conseguir" value={goal.outcome} maxLength={200} onChange={(value) => edit((next) => { next.goal.outcome = value; })} />
              <TextField label="Ahora" value={goal.current} maxLength={60} onChange={(value) => edit((next) => { next.goal.current = value; })} />
              <TextField label="Meta" value={goal.target} maxLength={60} onChange={(value) => edit((next) => { next.goal.target = value; })} />
              <TextField label="Unidad" value={goal.unit} maxLength={60} placeholder="trabajos al mes" onChange={(value) => edit((next) => { next.goal.unit = value; })} />
              <TextField label="Plazo" value={goal.deadline} maxLength={60} onChange={(value) => edit((next) => { next.goal.deadline = value; })} />
            </div>
          </section>

          <section aria-labelledby="dx-problemas" className="space-y-4">
            <SectionTitle id="dx-problemas">Problemas</SectionTitle>
            <Field label="Buscar un problema">
              <Input type="search" value={query} maxLength={200} autoComplete="off" aria-controls="dx-resultados"
                placeholder="facturas, se me escapan mensajes, presupuestos…"
                onChange={(event) => { setQuery(event.target.value); setArea(null); }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || !query.trim()) return;
                  event.preventDefault();
                  addFirstResult();
                }} />
            </Field>
            <div role="group" aria-label="Áreas" className="flex flex-wrap gap-2">
              {AREAS.map((id) => (
                <button key={id} type="button" aria-pressed={area === id}
                  onClick={() => { setArea(area === id ? null : id); setQuery(""); }}
                  className={cn(
                    "h-8 rounded-full border px-3 text-sm font-medium",
                    area === id ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}>
                  {AREA_LABELS[id]}
                </button>
              ))}
            </div>
            {(results.length > 0 || query.trim()) && (
              <ul id="dx-resultados" className="panel divide-y">
                {results.map((item) => (
                  <li key={item.id}>
                    <button type="button" disabled={added.has(item.id)}
                      onClick={() => add(opportunityFromCatalog(item, crypto.randomUUID()))}
                      className="flex w-full items-baseline justify-between gap-4 px-4 py-3 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent">
                      <span>{item.symptom}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{added.has(item.id) ? "Añadido" : AREA_LABELS[item.area]}</span>
                    </button>
                  </li>
                ))}
                {query.trim() && (
                  <li>
                    <button type="button" onClick={() => add(customOpportunity(query, crypto.randomUUID()))}
                      className="w-full px-4 py-3 text-left text-sm font-semibold hover:bg-muted focus-visible:bg-muted focus-visible:outline-none">
                      Crear problema: «{query.trim()}»
                    </button>
                  </li>
                )}
              </ul>
            )}
            {draft.opportunities.map((opportunity) => (
              <OpportunityCard
                key={opportunity.id}
                opportunity={opportunity}
                item={opportunity.catalogId ? catalogById.get(opportunity.catalogId) : undefined}
                primary={draft.primaryId === opportunity.id}
                change={(fn) => edit((next) => {
                  const target = next.opportunities.find((candidate) => candidate.id === opportunity.id);
                  if (target) fn(target);
                })}
                onPrimary={(checked) => edit((next) => { next.primaryId = checked ? opportunity.id : null; })}
                onRemove={() => remove(opportunity.id)}
              />
            ))}
          </section>

          <section aria-labelledby="dx-cierre" className="space-y-4">
            <SectionTitle id="dx-cierre">Cierre</SectionTitle>
            <TextArea label="Hallazgo en una frase" value={draft.finding} maxLength={500} onChange={(value) => edit((next) => { next.finding = value; })} />
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Siguiente paso</p>
              <SegmentedControl<Decision | "">
                label="Siguiente paso"
                value={draft.decision.kind ?? ""}
                options={DECISION_OPTIONS}
                onChange={(kind) => edit((next) => { next.decision.kind = kind || null; })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Responsable" value={draft.decision.owner} maxLength={120} onChange={(value) => edit((next) => { next.decision.owner = value; })} />
              <TextField label="Fecha" type="date" value={draft.decision.dueDate} onChange={(value) => edit((next) => { next.decision.dueDate = value; })} />
            </div>
            <TextArea label="Notas internas" rows={4} value={draft.internalNotes} maxLength={4000} onChange={(value) => edit((next) => { next.internalNotes = value; })} />
          </section>
        </div>

        <aside aria-labelledby="dx-resumen" className="panel panel-padding space-y-5 lg:sticky lg:top-8">
          <SectionTitle id="dx-resumen">Resumen</SectionTitle>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Objetivo</dt>
              <dd className="mt-0.5 font-medium wrap-anywhere">{[goal.outcome, range].filter(Boolean).join(". ") || "Sin definir"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Prioridad principal</dt>
              <dd className="mt-0.5 font-medium wrap-anywhere">{primary?.symptom || "Sin elegir"}</dd>
            </div>
          </dl>
          {draft.opportunities.length > 0 && (
            <ol className="divide-y border-t text-sm">
              {draft.opportunities.map((opportunity) => (
                <li key={opportunity.id} className={cn("grid gap-0.5 py-2.5", opportunity.id === draft.primaryId && "border-l-2 border-l-primary pl-2.5")}>
                  <a href={`#problema-${opportunity.id}`} className="font-medium hover:underline">{opportunity.symptom || "Sin título"}</a>
                  <span className="text-xs text-muted-foreground">{GROUP_LABELS[opportunity.group]} · {shortImpact(opportunity)}</span>
                </li>
              ))}
            </ol>
          )}
          <Button className="w-full" onClick={() => { setSheet(true); window.scrollTo({ top: 0 }); }}>Ver hoja del cliente</Button>
        </aside>
      </div>

      <ClientSheet report={report} className={sheet ? undefined : "hidden print:grid"} />
    </>
  );
}
