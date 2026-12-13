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
export type CharacterPayload = { groupeAutre?: string | null; gradeAutre?: string | null };

/** Musique : le perso visé est `Suggestion.characterId`. */
export type SoundPayload = { titre: string; artiste: string | null; url: string };

/** Entreprise ou groupe : le nom est `Suggestion.nom`, le logo `Suggestion.imageUrl`. */
export type GroupePayload = { type: GroupeType; description: string | null };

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
    return { label: (meta?.label ?? "Groupe").toUpperCase(), color: "#6EE7A0" };
  }
  return s.characterId
    ? { label: "MODIFICATION", color: "#F6B26B" }
    : { label: "NOUVEAU PERSO", color: "#8AB4FF" };
}
