/** Badges de contribution selon le total de points. */
export const BADGE_THRESHOLDS = {
  "first-step": 10,
  contributor: 50,
  expert: 150,
  legend: 300,
} as const;

export function computeBadges(totalPoints: number): string[] {
  return Object.entries(BADGE_THRESHOLDS)
    .filter(([, min]) => totalPoints >= min)
    .map(([key]) => key);
}

/** Paliers de création (publications), du plus bas au plus haut. */
const CREATION_TIERS = ["first-creation", "active-creator", "prolific-creator"];
/** Tous les badges qui disent déjà « créateur ». */
const CREATION_BADGES = [...CREATION_TIERS, "versatile-creator"];

/** Vrai si un badge de création est affiché : la pastille « Créateur » ferait doublon. */
export function hasCreationBadge(badges: string[]): boolean {
  return badges.some((b) => CREATION_BADGES.includes(b));
}

/**
 * Badges à afficher dans l'en-tête du profil : sans doublon, et un seul badge par
 * série de paliers (points, publications) : le dernier obtenu, c'est-à-dire le plus haut.
 */
export function headerBadges(badges: string[]): string[] {
  const pointTiers = Object.entries(BADGE_THRESHOLDS)
    .sort((a, b) => a[1] - b[1])
    .map(([key]) => key);
  const owned = new Set(badges);
  const highest = (tiers: string[]) => [...tiers].reverse().find((k) => owned.has(k));

  const inTiers = new Set([...pointTiers, ...CREATION_TIERS]);
  const others = [...owned].filter((k) => !inTiers.has(k));
  return [highest(pointTiers), highest(CREATION_TIERS), ...others].filter((k): k is string => !!k);
}
