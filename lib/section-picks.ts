// Sections proposées pour une appartenance, rangées dans un seul texte :
// « K-9 › Chef d'unité, PA » = section K-9 avec son grade de section, puis la section PA sans grade.

const SEP = " › ";

export type SectionPick = { section: string; grade: string | null };

export function parseSectionPicks(value: string): SectionPick[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [section, grade] = part.split(SEP).map((x) => x.trim());
      return { section, grade: grade || null };
    });
}

export function formatSectionPicks(picks: SectionPick[]): string {
  return picks.map((p) => (p.grade ? `${p.section}${SEP}${p.grade}` : p.section)).join(", ");
}
