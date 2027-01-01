// Rubriques du journal des modifications. Fichier sans dépendance serveur.
export const JOURNAL_SECTIONS = [
  { key: "characters", label: "Persos" },
  { key: "players", label: "Joueurs" },
  { key: "groupes", label: "Groupes" },
  { key: "liens", label: "Liens entre groupes" },
  { key: "modeles", label: "Modèles et catégories" },
  { key: "lore", label: "Lore" },
  { key: "moderation", label: "Propositions" },
] as const;

export type JournalSection = (typeof JOURNAL_SECTIONS)[number]["key"];

/** Ce qui a changé : la valeur d'avant et celle d'après, déjà écrites pour être lues. */
export type JournalDetail = { champ: string; avant: string | null; apres: string | null };

export const isJournalSection = (v: string | undefined): v is JournalSection =>
  JOURNAL_SECTIONS.some((s) => s.key === v);
