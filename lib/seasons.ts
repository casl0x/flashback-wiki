// Périodes de l'année : badge de saison à gagner et décoration du site.
// Partagé client / serveur (aucun accès base de données).

export type DecorKind = "noel";

export type Season = {
  /** Clé du badge gagné (doit exister dans BADGES_CONFIG). */
  badge: string;
  decor: DecorKind;
  /** Fenêtre où une contribution validée fait gagner le badge (fin exclue). */
  earnFrom: string;
  earnUntil: string;
  /** Fin de la décoration du site (elle commence avec `earnFrom`). */
  decorUntil: string;
  /** Texte du bandeau affiché sous le menu pendant la période. */
  bannerText: string;
};

// Heures de Bruxelles : la saison suit le calendrier de la communauté.
export const SEASONS: Season[] = [
  {
    badge: "noel-2026",
    decor: "noel",
    earnFrom: "2026-12-01T00:00:00+01:00",
    earnUntil: "2027-01-01T00:00:00+01:00",
    decorUntil: "2027-01-07T00:00:00+01:00",
    bannerText:
      "C'est Noël sur le wiki : une contribution validée avant le 31 décembre fait gagner le badge et le cadre Noël 2026.",
  },
];

const inWindow = (at: Date, from: string, until: string) =>
  at >= new Date(from) && at < new Date(until);

/** Badges de saison gagnés par une contribution validée à cette date. */
export function seasonalBadgesAt(at: Date): string[] {
  return SEASONS.filter((s) => inWindow(at, s.earnFrom, s.earnUntil)).map((s) => s.badge);
}

/** Période dont la décoration est en cours, s'il y en a une. */
export function activeSeason(at: Date): Season | null {
  return SEASONS.find((s) => inWindow(at, s.earnFrom, s.decorUntil)) ?? null;
}

/** Vrai si le badge de la période peut encore être gagné à cette date. */
export function isEarnable(season: Season, at: Date): boolean {
  return inWindow(at, season.earnFrom, season.earnUntil);
}
