// Règles du pseudo du profil wiki, partagées entre client et serveur.
export const PSEUDO_MIN = 2;
export const PSEUDO_MAX = 32;

/** Pseudo nettoyé (espaces en trop retirés) ou message d'erreur. */
export function normalizePseudo(raw: string): { pseudo: string; error?: undefined } | { error: string } {
  const pseudo = raw.trim().replace(/\s+/g, " ");
  if (pseudo.length < PSEUDO_MIN || pseudo.length > PSEUDO_MAX) {
    return { error: `Le pseudo doit faire entre ${PSEUDO_MIN} et ${PSEUDO_MAX} caractères.` };
  }
  return { pseudo };
}
