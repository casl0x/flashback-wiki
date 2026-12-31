// Types de décoration et badges du site qu'un événement peut donner.
// Partagé client / serveur (aucun accès base de données).

export const DECOR_KINDS = [
  { key: "noel", label: "Noël", icon: "🎄", hint: "Guirlande sous le menu et neige qui tombe" },
  { key: "halloween", label: "Halloween", icon: "🎃", hint: "Guirlande orange et violette, chauves-souris" },
  { key: "none", label: "Aucune", icon: "📣", hint: "Bandeau seul, sans décoration" },
] as const;

export type DecorKind = (typeof DECOR_KINDS)[number]["key"];

export function isDecorKind(v: string): v is DecorKind {
  return DECOR_KINDS.some((d) => d.key === v);
}

/**
 * Badges du site (BADGES_CONFIG) prévus pour un événement. Ils débloquent aussi des
 * cosmétiques (cadre, titre, fond de carte : voir lib/cosmetics.ts).
 */
export const EVENT_SITE_BADGES = ["noel-2026"] as const;

/** Événement en cours, tel que l'envoie /api/site-event. */
export type ActiveSiteEvent = {
  id: string;
  name: string;
  decor: DecorKind;
  bannerText: string | null;
  /** Vrai tant que le badge de l'événement peut être gagné. */
  earnable: boolean;
};
