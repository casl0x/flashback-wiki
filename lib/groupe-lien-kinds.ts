// Types de lien entre deux groupes. Fichier sans dépendance serveur.
export type LienType = "ALLIES" | "CONFLIT" | "PROTEGE" | "FOURNIT" | "ISSU_DE";

export const LIEN_TYPES: LienType[] = ["ALLIES", "CONFLIT", "PROTEGE", "FOURNIT", "ISSU_DE"];

type LienMeta = {
  label: string;
  color: string;
  /** Trait sur l'organigramme : pointillés (stroke-dasharray) et épaisseur. */
  dash?: string;
  width: number;
  /** Lien à sens unique, du premier groupe (a) vers le second (b) : flèche sur l'organigramme. */
  sens?: {
    /** « LSPD protège Vagos ». */
    verbe: string;
    /** Libellé vu depuis le second groupe. */
    inverse: string;
  };
};

export const LIEN_META: Record<LienType, LienMeta> = {
  ALLIES: { label: "Alliés", color: "#5CC08B", width: 4 },
  CONFLIT: { label: "En conflit", color: "#FF8A8E", width: 3, dash: "11 7" },
  PROTEGE: { label: "Protège", color: "#4FB0DC", width: 3, sens: { verbe: "protège", inverse: "Protégé par" } },
  FOURNIT: { label: "Fournit", color: "#F5B83D", width: 3.5, dash: "1 8", sens: { verbe: "fournit", inverse: "Fourni par" } },
  ISSU_DE: { label: "Issu de", color: "#A996FF", width: 2, sens: { verbe: "est issu de", inverse: "À l'origine de" } },
};

export const isLienType = (v: string): v is LienType => (LIEN_TYPES as string[]).includes(v);

/** Mot placé entre les deux groupes : « et », ou le verbe d'un lien à sens unique. */
export const lienMot = (type: string) => (isLienType(type) && LIEN_META[type].sens?.verbe) || "et";

/** Libellé du lien vu depuis un des deux groupes. */
export const lienLabelFor = (l: Pick<GroupeLienView, "type" | "a">, groupeId: string) => {
  const meta = LIEN_META[l.type];
  return meta.sens && l.a !== groupeId ? meta.sens.inverse : meta.label;
};

/** Lien tel qu'affiché : les deux groupes par leur identifiant (a agit sur b quand le type a un sens). */
export type GroupeLienView = {
  id: string;
  type: LienType;
  note: string | null;
  versionId: string;
  a: string;
  b: string;
};
