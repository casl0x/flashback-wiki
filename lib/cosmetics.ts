import { headerBadges } from "@/lib/badge-thresholds";

// Cosmétiques de profil : cadre photo, titre et badges en vitrine.
// Chaque cosmétique se débloque avec un badge (palier de points, création, saison).
// Partagé client / serveur : le serveur valide les choix, l'affichage les revérifie.

export type AvatarFrame = {
  key: string;
  label: string;
  /** Badge qui débloque le cadre. */
  requires: string;
  /** Texte affiché sur un cadre encore verrouillé. */
  unlockHint: string;
  /** Fond de l'anneau (couleur, dégradé). */
  background: string;
  /** Halo autour du cadre. */
  glow?: string;
  /** L'anneau tourne lentement (coupé si l'utilisateur réduit les animations). */
  animated?: boolean;
};

export const AVATAR_FRAMES: AvatarFrame[] = [
  {
    key: "first-step",
    label: "Ambre",
    requires: "first-step",
    unlockHint: "10 points",
    background: "#F59E0B",
  },
  {
    key: "contributor",
    label: "Violet",
    requires: "contributor",
    unlockHint: "50 points",
    background: "linear-gradient(135deg, #B4ACFA, #7F77DD)",
  },
  {
    key: "expert",
    label: "Émeraude",
    requires: "expert",
    unlockHint: "150 points",
    background: "linear-gradient(135deg, #34D399, #0E7A5A)",
  },
  {
    key: "legend",
    label: "Or animé",
    requires: "legend",
    unlockHint: "300 points",
    background: "conic-gradient(#F6C453, #E8590C, #FFE3A1, #F6C453)",
    glow: "rgba(246, 196, 83, 0.5)",
    animated: true,
  },
  {
    key: "noel-2026",
    label: "Guirlande",
    requires: "noel-2026",
    unlockHint: "Contribuer en décembre 2026",
    background: "repeating-conic-gradient(#DC2626 0 22.5deg, #F5F5F5 22.5deg 45deg)",
    glow: "rgba(220, 38, 38, 0.35)",
  },
];

export type ProfileTitle = {
  key: string;
  label: string;
  requires: string;
  unlockHint: string;
};

// Noms épicènes : le même titre convient à tout le monde.
export const PROFILE_TITLES: ProfileTitle[] = [
  { key: "nouvelle-plume", label: "Nouvelle plume", requires: "first-step", unlockHint: "10 points" },
  { key: "archiviste", label: "Archiviste", requires: "contributor", unlockHint: "50 points" },
  { key: "detective", label: "Détective du wiki", requires: "contributor", unlockHint: "50 points" },
  { key: "encyclopediste", label: "Encyclopédiste", requires: "expert", unlockHint: "150 points" },
  { key: "pilier", label: "Pilier du wiki", requires: "expert", unlockHint: "150 points" },
  { key: "memoire", label: "Mémoire du serveur", requires: "legend", unlockHint: "300 points" },
  { key: "legende-vivante", label: "Légende vivante", requires: "legend", unlockHint: "300 points" },
  { key: "artiste", label: "Artiste de la ville", requires: "first-creation", unlockHint: "Première création" },
  { key: "touche-a-tout", label: "Touche-à-tout", requires: "versatile-creator", unlockHint: "Fan art et edit publiés" },
  { key: "lutin", label: "Lutin du wiki", requires: "noel-2026", unlockHint: "Contribuer en décembre 2026" },
];

/** Nombre maximum de badges en vitrine. */
export const MAX_FEATURED_BADGES = 3;

/** Cadre choisi, s'il est toujours débloqué. */
export function frameOf(key: string | null | undefined, badges: string[]): AvatarFrame | null {
  const f = AVATAR_FRAMES.find((x) => x.key === key);
  return f && badges.includes(f.requires) ? f : null;
}

/** Libellé du titre choisi, s'il est toujours débloqué. */
export function titleOf(key: string | null | undefined, badges: string[]): string | null {
  const t = PROFILE_TITLES.find((x) => x.key === key);
  return t && badges.includes(t.requires) ? t.label : null;
}

/** Badges en vitrine encore possédés, dans l'ordre choisi. */
export function featuredOf(featured: string[] | null | undefined, badges: string[]): string[] {
  return [...new Set(featured ?? [])].filter((b) => badges.includes(b)).slice(0, MAX_FEATURED_BADGES);
}

/** Badges de l'en-tête de profil : la vitrine si elle est remplie, sinon le choix automatique. */
export function profileHeaderBadges(badges: string[], featured: string[] | null | undefined): string[] {
  const shown = featuredOf(featured, badges);
  return shown.length ? shown : headerBadges(badges);
}

/** Couleur du titre : celle du palier de points le plus haut (mêmes teintes que le classement). */
export function titleColor(badges: string[]): string {
  if (badges.includes("legend")) return "#F6C453";
  if (badges.includes("expert")) return "#34D399";
  if (badges.includes("contributor")) return "#9D93F5";
  if (badges.includes("first-step")) return "#F59E0B";
  return "#A3A8B3";
}
