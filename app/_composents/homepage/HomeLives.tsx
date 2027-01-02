"use client";

import { livePreview, liveStatusFor, useLiveStatus, type LiveStatus } from "@/app/_composents/players/useLiveStatus";
import type { PlayerListItem } from "@/lib/player-page";
import Link from "next/link";
import { useMemo } from "react";

/** « En live maintenant » sur l'accueil : les trois lives les plus regardés. */
export default function HomeLives({ players }: { players: PlayerListItem[] }) {
  const { twitch, kick, loaded } = useLiveStatus();
  const lives = useMemo(() => {
    const out: { player: PlayerListItem; status: LiveStatus }[] = [];
    for (const player of players) {
      for (const c of player.chaines) {
        const status = liveStatusFor(c.platform, c.username, twitch, kick);
        if (status?.isLive) {
          out.push({ player, status });
          break;
        }
      }
    }
    return out.sort((a, b) => b.status.viewerCount - a.status.viewerCount);
  }, [players, twitch, kick]);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="h2-v3">En live maintenant</h2>
        <Link href="/joueurs" className="font-semibold text-lilac underline underline-offset-4 hover:text-white">
          {lives.length > 3 ? `Les ${lives.length} lives` : "Tous les joueurs"}
        </Link>
      </div>
      {lives.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {lives.slice(0, 3).map(({ player, status }) => (
            <Link key={player.id} href={`/joueurs/${player.id}`} className="flex min-w-0 flex-col gap-2.5 text-foreground no-underline">
              <span className="relative block aspect-16/10 overflow-hidden rounded-md bg-raise">
                {status.thumbnailUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={livePreview(status.thumbnailUrl, 640)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                )}
                <span className="absolute left-2.5 top-2.5 rounded-sm bg-live px-2 py-1 text-[13px] font-bold text-white">
                  Live · {status.viewerCount.toLocaleString("fr-FR")}
                </span>
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-[17px]">{player.pseudo}</strong>
                <span className="block truncate text-[15px] text-soft">{status.gameName ?? "En direct"}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="m-0 flex min-h-40 flex-1 items-center rounded-md bg-panel p-6 text-[17px] text-soft">
          {loaded ? "Personne n’est en live pour l’instant. Les lives apparaissent ici dès qu’ils démarrent." : "On regarde qui est en live…"}
        </p>
      )}
    </div>
  );
}
