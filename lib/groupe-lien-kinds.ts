// Types de lien entre deux groupes. Fichier sans dépendance serveur.
export type LienType = "ALLIES" | "CONFLIT" | "AFFAIRES" | "ENQUETE";

export const LIEN_TYPES: LienType[] = ["ALLIES", "CONFLIT", "AFFAIRES", "ENQUETE"];

export const LIEN_META: Record<LienType, { label: string; color: string; dashed?: boolean }> = {
  ALLIES: { label: "Alliés", color: "#5CC08B" },
  CONFLIT: { label: "En conflit", color: "#FF8A8E" },
  AFFAIRES: { label: "Affaires", color: "#F5B83D" },
  ENQUETE: { label: "Enquête", color: "#4FB0DC", dashed: true },
};

export const isLienType = (v: string): v is LienType => (LIEN_TYPES as string[]).includes(v);

/** Lien tel qu'affiché : les deux groupes par leur identifiant. */
export type GroupeLienView = {
  id: string;
  type: LienType;
  note: string | null;
  versionId: string;
  a: string;
  b: string;
};
