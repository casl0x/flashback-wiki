// Réglages des dons (page /soutenir et route de paiement Stripe).

/** Montants proposés en un clic, en euros. */
export const SUPPORT_PRESETS = [3, 5, 10, 20] as const;

/** Montant sélectionné par défaut, en euros. */
export const SUPPORT_DEFAULT = 5;

/** Bornes d'un don, en euros. */
export const SUPPORT_MIN = 1;
export const SUPPORT_MAX = 500;

/** Libellé affiché sur la page de paiement Stripe et dans le tableau de bord. */
export const SUPPORT_PRODUCT_NAME = "Soutien au Flashback Wiki";

/**
 * Convertit un montant saisi (« 5 », « 7,50 », « 7.5 ») en centimes.
 * Renvoie null si le montant est invalide ou hors bornes.
 */
export function parseSupportAmount(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().replace(",", ".");
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(v)) return null;
  const cents = Math.round(Number(v) * 100);
  if (cents < SUPPORT_MIN * 100 || cents > SUPPORT_MAX * 100) return null;
  return cents;
}
