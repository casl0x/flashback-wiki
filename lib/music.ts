import { visibleCharacter } from "@/lib/hidden-characters";
import { prisma } from "@/lib/db";
import { detectSoundPlatform, soundKey, type SoundPlatform } from "@/lib/media-embed";
import { loadSoundCharacters, otherSoundCharacters, type SoundCharacter, type SoundCharacters } from "@/lib/shared-sounds";
import { unstable_cache } from "next/cache";

export type MusicTrack = {
  id: string;
  titre: string;
  artiste: string | null;
  url: string;
  platform: SoundPlatform;
  /** Persos du joueur sur ce son. */
  characters: SoundCharacter[];
  /** Persos d'autres joueurs sur ce même son. */
  others: SoundCharacter[];
};

export type MusicPlayer = {
  id: string;
  pseudo: string;
  imageUrl: string | null;
  tracks: MusicTrack[];
};

/** Sons d'un joueur = sons de tous ses persos ; un son commun à plusieurs persos n'apparaît qu'une fois. */
export const toTracks = (
  characters: {
    id: string;
    nom: string;
    sounds: { id: string; titre: string; artiste: string | null; url: string; platform: string | null }[];
  }[],
  shared: SoundCharacters,
): MusicTrack[] => {
  const ownIds = characters.map((c) => c.id);
  const tracks = new Map<string, MusicTrack>();
  for (const c of characters) {
    for (const s of c.sounds) {
      const { key } = soundKey(s.url);
      const known = tracks.get(key);
      if (known) {
        if (!known.characters.some((x) => x.id === c.id)) known.characters.push({ id: c.id, nom: c.nom });
        continue;
      }
      tracks.set(key, {
        id: s.id,
        titre: s.titre,
        artiste: s.artiste,
        url: s.url,
        platform: detectSoundPlatform(s.url, s.platform),
        characters: [{ id: c.id, nom: c.nom }],
        others: otherSoundCharacters(shared, s.url, ownIds),
      });
    }
  }
  return [...tracks.values()];
};

/** Liens de tous les sons d'une liste de persos. */
export const soundUrls = (characters: { sounds: { url: string }[] }[]): string[] =>
  characters.flatMap((c) => c.sounds.map((s) => s.url));

async function loadMusicPlayers(): Promise<MusicPlayer[]> {
  try {
    const players = await prisma.player.findMany({
      where: { characters: { some: { ...visibleCharacter, sounds: { some: {} } } } },
      orderBy: { pseudo: "asc" },
      select: {
        id: true,
        pseudo: true,
        imageUrl: true,
        characters: {
          where: { ...visibleCharacter, sounds: { some: {} } },
          orderBy: { nom: "asc" },
          select: {
            id: true,
            nom: true,
            sounds: {
              orderBy: [{ ordre: "asc" }, { createdAt: "asc" }],
              select: { id: true, titre: true, artiste: true, url: true, platform: true },
            },
          },
        },
      },
    });
    const shared = await loadSoundCharacters(soundUrls(players.flatMap((p) => p.characters)));
    return players.map((p) => ({
      id: p.id,
      pseudo: p.pseudo.trim() || "Joueur",
      imageUrl: p.imageUrl,
      tracks: toTracks(p.characters, shared),
    }));
  } catch (error) {
    console.error("Failed to load music players", error);
    return [];
  }
}

export const getMusicPlayers = unstable_cache(loadMusicPlayers, ["music-players"], {
  revalidate: 300,
  tags: ["wiki-data"],
});
