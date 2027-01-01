import { GROUPE_TYPE_META, type GroupeType } from "@/lib/groupe-types";

// Types de proposition. « character » (fiche perso, création ou modification) utilise les
// colonnes de Suggestion ; les autres rangent leurs données dans `payload`.

export type SuggestionKind = "character" | "relation" | "sound" | "groupe" | "lore";

export const SUGGESTION_KINDS: SuggestionKind[] = ["character", "relation", "sound", "groupe", "lore"];

/**
 * Événement du lore : le titre est `Suggestion.nom`, la version `Suggestion.versionId`.
 * Avec `loreEventId`, c'est une modification d'un événement existant (l'état complet proposé).
 */
export type LorePayload = {
  loreEventId?: string;
  resume: string;
  clips: { url: string; titre: string | null }[];
  characters: { id: string; nom: string }[];
  groupes: { id: string; nom: string }[];
};

/** Vrai pour une proposition de modification d'un événement du lore existant. */
export const isLoreEdit = (s: { kind: string; payload: unknown }) =>
  s.kind === "lore" && !!(s.payload as LorePayload | null)?.loreEventId;

/** Relation : `label` décrit B vu de A (ex. « Collègue »), `inverse` décrit A vu de B (facultatif). */
export type RelationPayload = {
  aId: string;
  bId: string;
  aNom: string;
  bNom: string;
  label: string;
  inverse: string | null;
};

/** Passage proposé dans le parcours : un métier (entreprise, service public) ou un groupe, dans une version. */
export type ParcoursPassage = {
  kind: "metier" | "groupe";
  /** Nom du groupe tel qu'il existe sur le wiki. */
  groupe: string;
  versionId: string | null;
  grade: string | null;
  /** Sections cochées (services publics), au format de lib/section-picks. */
  section: string | null;
  /** Précision affichée sous le nom dans la hiérarchie (ex. « Par intérim »). */
  note: string | null;
};

/** Résumé d'un passage sur une ligne : « SASP · V5 · Sergent · K-9 · par intérim ». */
export const passageText = (p: ParcoursPassage) =>
  [p.groupe, p.versionId, p.grade, p.section, p.note].filter(Boolean).join(" · ");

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
  /** Passages ajoutés au parcours (métiers et groupes), chacun avec sa version. */
  parcours?: ParcoursPassage[];
  /**
   * Ordre proposé du parcours de la fiche : `m:<id>` (passage existant) ou `p:<n>` (n-ième de `parcours`),
   * avec un libellé (« V5 SASP ») pour la modération.
   */
  parcoursOrdre?: { ref: string; label: string }[];
};

/** Musique : le perso principal est `Suggestion.characterId`. */
export type SoundPayload = {
  titre: string;
  artiste: string | null;
  url: string;
  /** Persos en feat. */
  autres?: { id: string; nom: string }[];
};

/**
 * Entreprise ou groupe : le nom est `Suggestion.nom`, le logo `Suggestion.imageUrl`.
 * Avec `groupeId`, c'est une modification d'un groupe existant : seuls les champs renseignés changent.
 */
export type GroupePayload = {
  type: GroupeType;
  description: string | null;
  /** Photo d'équipe proposée (public_id Cloudinary), en couverture de la page du groupe. */
  photoUrl?: string;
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
  if (s.kind === "relation") return { label: "RELATION", color: "#CDB4FF" };
  if (s.kind === "sound") return { label: "MUSIQUE", color: "#E5A3F0" };
  if (s.kind === "lore")
    return isLoreEdit(s) ? { label: "MODIF. LORE", color: "#F6B26B" } : { label: "LORE", color: "#E63946" };
  if (s.kind === "groupe") {
    const type = (s.payload as GroupePayload | null)?.type;
    const meta = type ? GROUPE_TYPE_META[type] : null;
    const label = (meta?.label ?? "Groupe").toUpperCase();
    return isGroupeEdit(s) ? { label: `MODIF. ${label}`, color: "#F6B26B" } : { label, color: "#6EE7A0" };
  }
  return s.characterId
    ? { label: "MODIFICATION", color: "#F6B26B" }
    : { label: "NOUVEAU PERSO", color: "#CDB4FF" };
}
