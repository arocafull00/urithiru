import type { CatalogItem } from "./schemas";

const STOPWORDS = new Set(["de", "la", "el", "los", "las", "me", "se", "en", "y", "a", "que", "no", "un", "una", "por", "con", "mi", "mis", "lo", "al", "del", "es", "nos", "muy", "mas"]);

export function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();
}

function tokens(query: string): string[] {
  return normalize(query)
    .split(" ")
    .filter((token) => token.length > 1 && !STOPWORDS.has(token))
    .map((token) => (token.length > 4 && token.endsWith("s") ? token.slice(0, -1) : token));
}

export function searchCatalog(items: readonly CatalogItem[], query: string, limit = 6): CatalogItem[] {
  const words = tokens(query);
  if (!words.length) return [];
  const scored = items.map((item, index) => {
    const fields: [string, number][] = [
      [normalize(item.symptom), 3],
      [normalize(item.keywords.join(" ")), 2],
      [normalize(item.legacy.category), 1],
    ];
    let score = 0;
    let matched = 0;
    for (const word of words) {
      const best = Math.max(0, ...fields.filter(([text]) => text.includes(word)).map(([, weight]) => weight));
      score += best;
      if (best) matched += 1;
    }
    return { item, index, score, matched };
  });
  const needed = Math.ceil(words.length / 2);
  return scored
    .filter((entry) => entry.matched >= needed)
    .sort((a, b) => b.matched - a.matched || b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.item);
}
