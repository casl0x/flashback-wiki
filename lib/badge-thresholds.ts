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

/**
 * Badges à afficher dans l'en-tête du profil : sans doublon, et un seul badge de
 * points (le dernier obtenu, c'est-à-dire le plus haut palier). « Contributeur » est
 * omis, la pastille « Contributeur · x ajouts validés » le dit déjà.
 */
export function headerBadges(badges: string[]): string[] {
  const tiers = Object.entries(BADGE_THRESHOLDS).sort((a, b) => a[1] - b[1]).map(([key]) => key);
  const owned = new Set(badges);
  const latestTier = [...tiers].reverse().find((k) => owned.has(k));
  const others = [...owned].filter((k) => !tiers.includes(k));
  const result = latestTier && latestTier !== "contributor" ? [latestTier, ...others] : others;
  return result;
}
