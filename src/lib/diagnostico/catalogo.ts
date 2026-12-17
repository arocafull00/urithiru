import { catalogSchema, type Catalog } from "./schemas";

export type CatalogRefs = { cases: readonly string[]; tools: readonly string[] };

export function parseCatalog(raw: unknown, refs: CatalogRefs): Catalog {
  const catalog = catalogSchema.parse(raw);
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const item of catalog.items) {
    if (seen.has(item.id)) problems.push(`Duplicate id: ${item.id}`);
    seen.add(item.id);
    for (const slug of item.caseSlugs) if (!refs.cases.includes(slug)) problems.push(`${item.id}: unknown case ${slug}`);
    for (const slug of item.toolSlugs) if (!refs.tools.includes(slug)) problems.push(`${item.id}: unknown tool ${slug}`);
  }
  if (problems.length) throw new Error(`Invalid diagnostic catalog\n${problems.join("\n")}`);
  return catalog;
}
