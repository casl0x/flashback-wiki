import EmptyState from "@/app/_composents/EmptyState";
import type { PlayerPageData } from "@/lib/player-page";
import PlayerHero from "./PlayerHero";
import PlayerMusic from "./PlayerMusic";
import PlayerVersionRows from "./PlayerVersionRows";

export default function PlayerPage({ p }: { p: PlayerPageData }) {
  const music = p.tracks.length > 0;
  return (
    <>
      <PlayerHero p={p} />
      <main
        className={`wrap-v3 grid grid-cols-1 items-start gap-x-12 gap-y-14 pb-16 pt-12 ${music ? "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" : ""}`}
      >
        {p.rows.length === 0 ? (
          <EmptyState message="Ce joueur n’a pas encore de personnage." />
        ) : (
          <PlayerVersionRows rows={p.rows} />
        )}
        <PlayerMusic tracks={p.tracks} />
      </main>
    </>
  );
}
