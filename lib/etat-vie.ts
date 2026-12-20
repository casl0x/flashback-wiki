// État affiché d'un personnage : l'état enregistré, ou « Inactif » calculé.
// Fichier sans dépendance serveur : utilisable côté client comme côté serveur.

export type EtatVieDb = "EN_VIE" | "MORT" | "PARTI" | "DISPARU" | "PRISON";
/** État affiché : l'état enregistré, ou INACTIF (en vie mais absent de la version en cours). */
export type EtatAffiche = EtatVieDb | "INACTIF";

/**
 * Version actuelle : celle cochée « en cours » dans l'admin, sinon la plus récente (V6 > V5…).
 */
export function pickCurrentVersionId(versions: { id: string; enCours: boolean }[]): string | null {
  const enCours = versions.find((v) => v.enCours);
  if (enCours) return enCours.id;
  const rank = (id: string) => Number(id.match(/\d+/)?.[0] ?? -1);
  return [...versions].sort((a, b) => rank(a.id) - rank(b.id)).at(-1)?.id ?? null;
}

/**
 * « En vie » devient « Inactif » quand le perso a des versions mais qu'aucune n'est la
 * version en cours. Les autres états (mort, parti…) restent tels quels, et sans version
 * actuelle sur le wiki rien ne change.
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
