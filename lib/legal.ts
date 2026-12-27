// Informations affichées dans les pages légales (mentions, confidentialité, CGU).

/** Éditeur du site (pseudonyme). */
export const LEGAL_EDITOR = "Caslox";

/** Lien Linktree de l'éditeur (pied de page). */
export const EDITOR_LINKTREE = "https://linktr.ee/caslox";

/** Contact pour les demandes RGPD, les retraits de contenu et les signalements. */
export const LEGAL_EMAIL = "caslox.contact@gmail.com";

/** Âge minimum pour créer un compte. */
export const LEGAL_MIN_AGE = 13;

/** Date de dernière mise à jour des pages légales (affichée en haut de chaque page). */
export const LEGAL_UPDATED_AT = "27 décembre 2026";

export const LEGAL_LINKS = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/conditions-utilisation", label: "Conditions d'utilisation" },
] as const;

/**
 * Page Ko-fi pour les dons facultatifs (ex. "https://ko-fi.com/caslox").
 * Tant qu'elle est vide, le lien du pied de page est masqué et la page /soutenir
 * indique que les dons arrivent bientôt.
 */
export const SUPPORT_URL = "https://ko-fi.com/caslox";
