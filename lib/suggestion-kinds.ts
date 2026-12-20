import { GROUPE_TYPE_META, type GroupeType } from "@/lib/groupe-types";

// Types de proposition. « character » (fiche perso, création ou modification) utilise les
// colonnes de Suggestion ; les trois autres rangent leurs données dans `payload`.

export type SuggestionKind = "character" | "relation" | "sound" | "groupe";

export const SUGGESTION_KINDS: SuggestionKind[] = ["character", "relation", "sound", "groupe"];

/** Relation : `label` décrit B vu de A (ex. « Collègue »), `inverse` décrit A vu de B (facultatif). */
export type RelationPayload = {
  aId: string;
  bId: string;
  aNom: string;
  bNom: string;
  label: string;
  inverse: string | null;
};

/** Proposition de fiche : le métier est dans les colonnes `groupe` / `grade` / `section`, le groupe (gang, orga…) ici. */
export type CharacterPayload = {
  groupeAutre?: string | null;
  gradeAutre?: string | null;
  /** Précision affichée sous le nom dans la hiérarchie du métier / du groupe (ex. « Par intérim »). */
  noteMetier?: string | null;
  noteAutre?: string | null;
  /** Version du passage proposé dans le parcours (métier / groupe) ; sans elle, on prend `Suggestion.versionId`. */
  versionMetier?: string | null;
  versionAutre?: string | null;
};

/** Musique : le perso visé est `Suggestion.characterId`. */
export type SoundPayload = { titre: string; artiste: string | null; url: string };

/**
 * Entreprise ou groupe : le nom est `Suggestion.nom`, le logo `Suggestion.imageUrl`.
 * Avec `groupeId`, c'est une modification d'un groupe existant : seuls les champs renseignés changent.
 */
export type GroupePayload = {
  type: GroupeType;
  description: string | null;
  groupeId?: string;
  /** Modification : version dont la fiche porte la description proposée (sinon la description générale). */
  versionId?: string | null;
  /** Modification : explications de grades proposées (vide = retirer l'explication). */
  gradeNotes?: { gradeId: string; nom: string; note: string | null }[];
};

/** Vrai pour une proposition de modification d'un groupe existant. */
export const isGroupeEdit = (s: { kind: string; payload: unknown }) =>
  s.kind === "groupe" && !!(s.payload as GroupePayload | null)?.groupeId;

/** Libellé court (majuscules) et couleur affichés sur les cartes de modération et « Mes propositions ». */
export function suggestionKindLabel(s: {
  kind: string;
  characterId: string | null;
  payload: unknown;
}): { label: string; color: string } {
  if (s.kind === "relation") return { label: "RELATION", color: "#8AB4FF" };
  if (s.kind === "sound") return { label: "MUSIQUE", color: "#E5A3F0" };
  if (s.kind === "groupe") {
    const type = (s.payload as GroupePayload | null)?.type;
    const meta = type ? GROUPE_TYPE_META[type] : null;
    const label = (meta?.label ?? "Groupe").toUpperCase();
    return isGroupeEdit(s) ? { label: `MODIF. ${label}`, color: "#F6B26B" } : { label, color: "#6EE7A0" };
  }
  return s.characterId
    ? { label: "MODIFICATION", color: "#F6B26B" }
    : { label: "NOUVEAU PERSO", color: "#8AB4FF" };
}
