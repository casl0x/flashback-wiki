import type { PlayerPageData } from "@/lib/player-page";
import PlayerMusic from "./PlayerMusic";
import PlayerHero from "./PlayerHero";
import PlayerVersionRows from "./PlayerVersionRows";

export default function PlayerPage({ p }: { p: PlayerPageData }) {
  return (
    <div className="min-h-full bg-[#130D1A] text-[15px] leading-normal text-[#F4EEFF]">
      <PlayerHero p={p} />

      <main className="mx-auto flex max-w-320 flex-col gap-8 px-4 pb-16 pt-8 sm:px-5">
        {p.rows.length === 0 ? (
          <p className="m-0 rounded-xl border border-dashed border-[#4D3F63] p-8 text-center text-[#B9ABCF]">
            Ce joueur n’a pas encore de personnage.
          </p>
        ) : (
          <PlayerVersionRows rows={p.rows} />
        )}
        <PlayerMusic tracks={p.tracks} />
      </main>
    </div>
  );
}
