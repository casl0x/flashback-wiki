export const DEFAULT_BANNER_COLOR = "#CDB4FF";
export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Aplat de l'en-tête de profil : la couleur choisie, sinon le lilas du site. */
export function profileColor(color: string | null | undefined): string {
  return color && HEX_COLOR_RE.test(color) ? color : DEFAULT_BANNER_COLOR;
}
