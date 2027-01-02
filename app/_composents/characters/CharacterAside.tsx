"use client";

import { PlayerBadges } from "@/app/_composents/admin/PlayerBadges";
import { liveStatusFor, useLiveStatus } from "@/app/_composents/players/useLiveStatus";
import ShowMoreGrid from "@/app/_composents/ui/ShowMoreGrid";
import { Portrait } from "@/app/_composents/v3/ui";
import type { CharacterPageData } from "@/lib/character-page";
import Link from "next/link";
import SectionTitle from "./SectionTitle";

const PLATFORM_LABEL = { twitch: "Twitch", kick: "Kick" } as const;

// Clés du JSON `reseaux` (voir RESEAUX_OPTIONS dans l'admin joueurs).
const RESEAUX: { key: string; label: string }[] = [
  { key: "youtube", label: "YouTube" },
  { key: "tiktok", label: "TikTok" },
  { key: "instagram", label: "Instagram" },
  { key: "twitter", label: "X" },
];

type Player = NonNullable<CharacterPageData["player"]>;

/** Joueur de la fiche, avec son live en cours quand il y en a un. */
export function PlayerPanel({ player }: { player: Player }) {
  const { twitch, kick } = useLiveStatus();
  const channel = player.chaines.find((c) => liveStatusFor(c.platform, c.username, twitch, kick)?.isLive);
  const live = channel ? liveStatusFor(channel.platform, channel.username, twitch, kick) : null;
  const links = [
    ...player.chaines.map((c) => ({
      href: c.url,
      label: c.platform ? PLATFORM_LABEL[c.platform] : "Chaîne",
    })),
    ...RESEAUX.filter((r) => player.reseaux[r.key]).map((r) => ({
      href: player.reseaux[r.key],
      label: r.label,
    })),
  ];

  return (
    <section aria-labelledby="player-h" className="overflow-hidden rounded-md bg-panel">
      {channel && live && (
        <a
          href={channel.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block bg-live px-5 py-3 text-[16px] font-bold text-white no-underline hover:underline"
        >
          En live, {live.viewerCount.toLocaleString("fr-FR")} spectateur{live.viewerCount > 1 ? "s" : ""}
        </a>
      )}
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-4">
          <Portrait nom={player.pseudo} imageUrl={player.imageUrl} size={64} round />
          <div className="flex min-w-0 flex-col">
            <span className="text-[14px] text-soft">Joué par</span>
            <h2 id="player-h" className="display m-0 wrap-break-word text-[34px]">
              {player.pseudo}
            </h2>
            <span className="text-[14px] text-soft">
              {player.totalCharacters} personnage{player.totalCharacters > 1 ? "s" : ""}
            </span>
          </div>
        </div>
        {player.badges.length > 0 && <PlayerBadges badges={player.badges} size="md" />}
        <Link
          href={`/joueurs/${player.id}`}
          className="inline-flex min-h-12 items-center justify-center rounded-md bg-foreground px-4 text-center font-bold text-ink no-underline hover:bg-lilac"
        >
          Voir la fiche de {player.pseudo}
        </Link>
        {links.length > 0 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center text-[15px] font-semibold text-lilac underline underline-offset-4 hover:text-white"
              >
                {l.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function OtherCharacters({ player }: { player: Player }) {
  if (player.others.length === 0) return null;
  return (
    <section aria-labelledby="others-h" className="flex flex-col gap-5 border-t border-line pt-10">
      <SectionTitle id="others-h">{player.pseudo} joue aussi</SectionTitle>
      <ShowMoreGrid limit={12} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {player.others.map((o) => (
          <Link
            key={o.id}
            href={`/personnages/${o.id}`}
            className="group flex min-w-0 items-center gap-3.5 rounded-md bg-panel p-3 text-foreground no-underline transition-colors hover:bg-raise"
          >
            <Portrait nom={o.nom} imageUrl={o.imageUrl} color={o.version?.color} size={72} gray={o.etatVie === "MORT"} />
            <span className="flex min-w-0 flex-col">
              <strong className="text-[17px] leading-tight group-hover:underline">{o.nom}</strong>
              <span className="text-[15px] text-soft">{[o.version?.id, o.job].filter(Boolean).join(", ")}</span>
            </span>
          </Link>
        ))}
      </ShowMoreGrid>
    </section>
  );
}
