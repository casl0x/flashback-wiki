import { readable } from "@/lib/color";

export const BADGES_CONFIG = [
  {
    key: "first-step",
    label: "Débutant",
    description: "10 points",
    icon: "⭐",
    color: "#F2704F",
    bg: "rgba(242,112,79,0.12)",
    border: "rgba(242,112,79,0.3)",
  },
  {
    key: "contributor",
    label: "Contributeur",
    description: "50 points",
    icon: "🔷",
    color: "#A996FF",
    bg: "rgba(169,150,255,0.12)",
    border: "rgba(169,150,255,0.3)",
  },
  {
    key: "expert",
    label: "Expert",
    description: "150 points",
    icon: "💎",
    color: "#5CC08B",
    bg: "rgba(92,192,139,0.12)",
    border: "rgba(92,192,139,0.3)",
  },
  {
    key: "legend",
    label: "Légende",
    description: "300 points",
    icon: "👑",
    color: "#F5B83D",
    bg: "rgba(245,184,61,0.12)",
    border: "rgba(245,184,61,0.3)",
  },
  {
    key: "first-creation",
    label: "Première création",
    description: "Première publication (fan art ou edit)",
    icon: "🎨",
    color: "#ec4899",
    bg: "rgba(236,72,153,0.12)",
    border: "rgba(236,72,153,0.3)",
  },
  {
    key: "active-creator",
    label: "Créateur actif",
    description: "5 publications",
    icon: "🖌️",
    color: "#06b6d4",
    bg: "rgba(6,182,212,0.12)",
    border: "rgba(6,182,212,0.3)",
  },
  {
    key: "prolific-creator",
    label: "Créateur prolifique",
    description: "15 publications",
    icon: "🌟",
    color: "#eab308",
    bg: "rgba(234,179,8,0.12)",
    border: "rgba(234,179,8,0.3)",
  },
  {
    key: "versatile-creator",
    label: "Polyvalent",
    description: "A publié un fan art et un edit",
    icon: "🎭",
    color: "#f97316",
    bg: "rgba(249,115,22,0.12)",
    border: "rgba(249,115,22,0.3)",
  },
  {
    key: "noel-2026",
    label: "Noël 2026",
    description: "Contribution validée en décembre 2026",
    icon: "🎄",
    color: "#F87171",
    bg: "rgba(220,38,38,0.14)",
    border: "rgba(220,38,38,0.35)",
  },
] as const;

export type BadgeKey = (typeof BADGES_CONFIG)[number]["key"];

const HEADER_CLS = "inline-flex min-h-8 items-center gap-1.5 rounded-sm bg-ink px-2.5 text-[14px] font-bold";
const DEFAULT_CLS = "inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-[14px] font-bold";

/** `header` : fond sombre, pour l'aplat de couleur de l'en-tête de profil. */
export function BadgePill({ badgeKey, header = false }: { badgeKey: string; header?: boolean }) {
  const cfg = BADGES_CONFIG.find((b) => b.key === badgeKey);
  if (!cfg) return null;
  return (
    <span
      className={header ? HEADER_CLS : DEFAULT_CLS}
      style={header ? { color: cfg.color } : { color: cfg.color, background: cfg.bg }}
      title={cfg.description}
    >
      <span>{cfg.icon}</span>
      {cfg.label}
    </span>
  );
}

/** Badge personnalisé (écrit dans l'admin) : mêmes teintes que les autres, dérivées de sa couleur. */
export function CustomBadgePill({
  badge,
  header = false,
}: {
  badge: { label: string; description: string | null; icon: string; color: string };
  header?: boolean;
}) {
  return (
    <span
      className={header ? HEADER_CLS : DEFAULT_CLS}
      style={
        header
          ? { color: readable(badge.color) }
          : { color: readable(badge.color), background: `${badge.color}1F` }
      }
      title={badge.description ?? undefined}
    >
      <span>{badge.icon}</span>
      {badge.label}
    </span>
  );
}
