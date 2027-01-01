import SectionTitle from "@/app/_composents/characters/SectionTitle";
import SoundList from "@/app/_composents/characters/SoundList";
import type { MusicTrack } from "@/lib/music";

/** Toutes les musiques des persos du joueur, directement sur sa fiche. */
export default function PlayerMusic({ tracks }: { tracks: MusicTrack[] }) {
  if (tracks.length === 0) return null;
  return (
    <section aria-labelledby="player-music-h" className="flex min-w-0 flex-col gap-4">
      <SectionTitle id="player-music-h">Ses sons</SectionTitle>
      <SoundList sounds={tracks} limit={10} />
    </section>
  );
}
