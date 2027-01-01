import PlayersPageClient from "@/app/_composents/players/PlayersPageClient";
import { getPlayersList } from "@/lib/player-page";
import type { Metadata } from "next";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Joueurs – Flashback Wiki",
};

export default async function JoueursPage() {
  const players = await getPlayersList();

  return (
    <main className="wrap-v3 pb-16 pt-10">
      <PlayersPageClient players={players} />
    </main>
  );
}
