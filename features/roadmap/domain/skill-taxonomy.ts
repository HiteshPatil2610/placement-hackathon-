/**
 * Governed skill taxonomy (roadmap 3.2, 3.6).
 *
 * Free-typed skill names ("reactjs", "React.js", "JS") map to one canonical
 * entry through a versioned alias table, so a gap report or a recruiter
 * filter never treats two spellings as two skills. An unknown name stays
 * unmapped and is flagged for a human, never guessed.
 *
 * Pure.
 */

export interface TaxonomyEntry {
  id: string;
  name: string;
  category: "Programming" | "Web" | "Data" | "Cloud & DevOps" | "Core engineering" | "Professional";
  aliases: string[];
}

export interface TaxonomyMatch {
  input: string;
  entry: TaxonomyEntry | null;
}

/** Lower-case, trim, collapse spaces and drop dots/hyphens: "React.js " -> "reactjs". */
export function normalizeSkillName(name: string): string {
  return name.toLowerCase().trim().replace(/[.\-_]/g, "").replace(/\s+/g, " ");
}

export function buildTaxonomyIndex(entries: TaxonomyEntry[]): Map<string, TaxonomyEntry> {
  const index = new Map<string, TaxonomyEntry>();
  for (const entry of entries) {
    for (const name of [entry.name, ...entry.aliases]) index.set(normalizeSkillName(name), entry);
  }
  return index;
}

export function mapToTaxonomy(names: string[], index: Map<string, TaxonomyEntry>): TaxonomyMatch[] {
  return names.map((input) => ({ input, entry: index.get(normalizeSkillName(input)) ?? null }));
}
