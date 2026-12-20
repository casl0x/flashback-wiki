// État affiché d'un personnage : l'état enregistré, ou « Inactif » calculé.
// Fichier sans dépendance serveur : utilisable côté client comme côté serveur.

export type EtatVieDb = "EN_VIE" | "MORT" | "PARTI" | "DISPARU" | "PRISON";
/** État affiché : l'état enregistré, ou INACTIF (en vie mais absent de la version en cours). */
export type EtatAffiche = EtatVieDb | "INACTIF";

/**
 * « En vie » devient « Inactif » quand le perso a des versions mais qu'aucune n'est la
 * version en cours. Les autres états (mort, parti…) restent tels quels, et sans version
 * en cours sur le wiki rien ne change.
 */
export function etatAffiche(
  etatVie: string | null | undefined,
  versionIds: string[],
  currentVersionId: string | null | undefined,
): EtatAffiche {
  const etat = (etatVie ?? "EN_VIE") as EtatVieDb;
  if (etat !== "EN_VIE" || !currentVersionId || versionIds.length === 0) return etat;
  return versionIds.includes(currentVersionId) ? etat : "INACTIF";
}
