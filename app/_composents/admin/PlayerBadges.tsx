import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Code, Music, Star, Trophy, Tv } from "lucide-react";
import { ComponentType } from "react";

type BadgeConfig = {
  key: string;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  color: string;
  bg: string;
};

export const BADGES_CONFIG: BadgeConfig[] = [
  {
    key: "streamer",
    label: "Streamer actif",
    description: "Ce joueur stream un personnage présent sur le serveur.",
    icon: Tv,
    color: "#CDB4FF",
    bg: "rgba(168,85,247,0.12)",
  },
  {
    key: "musicien",
    label: "Musicien",
    description: "Ce joueur fait de la musique (que ce soit en rp ou non).",
    icon: Music,
    color: "#FF9CC9",
    bg: "rgba(236,72,153,0.12)",
  },
  {
    key: "staff",
    label: "Staff",
    description:
      "Ce joueur fait partie de l'équipe d'admin du serveur.",
    icon: Star,
    color: "#F5B83D",
    bg: "rgba(245,158,11,0.12)",
  },
  {
    key: "veteran",
    label: "Pilier",
    description: "Ce joueur est présent sur le serveur depuis la V1.",
    icon: Trophy,
    color: "#5CC08B",
    bg: "rgba(34,197,94,0.12)",
  },
  {
    key: "dev",
    label: "Dev",
    description: "Ce joueur fait partie de l'équipe de développement du serveur.",
    icon: Code,
    color: "#4FB0DC",
    bg: "rgba(6,182,212,0.12)",
  },
];

export type BadgeKey = (typeof BADGES_CONFIG)[number]["key"];

export function PlayerBadges({
  badges,
  size = "sm",
}: {
  badges: string[];
  size?: "sm" | "md";
}) {
  if (!badges?.length) return null;

  return (
    <TooltipProvider>
      <div className="flex flex-wrap gap-1">
        {badges.map((b) => {
          const cfg = BADGES_CONFIG.find((c) => c.key === b);
          if (!cfg) return null;
          const Icon = cfg.icon;
          return (
            <Tooltip key={b}>
              <TooltipTrigger>
                <span
                  style={{ color: cfg.color }}
                  className={`inline-flex cursor-default items-center gap-1.5 rounded-sm bg-ink font-bold ${
                    size === "sm"
                      ? "px-1.5 py-1 text-[14px]"
                      : "px-2.5 py-1.5 text-[14px]"
                  }`}
                >
                  <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
                  {size === "md" && <span>{cfg.label}</span>}
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-center">
                <p className="text-[14px] text-muted-foreground">
                  {cfg.description}
                </p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
