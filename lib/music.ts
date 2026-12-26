import { visibleCharacter } from "@/lib/hidden-characters";
import { prisma } from "@/lib/db";
import { detectSoundPlatform, soundKey, type SoundPlatform } from "@/lib/media-embed";
import { loadFeaturedSounds, loadSoundFeats, type FeaturedSound, type SoundCharacter, type SoundFeats } from "@/lib/sound-feats";
import { unstable_cache } from "next/cache";

export type MusicTrack = {
  id: string;
  titre: string;
  artiste: string | null;
  url: string;
  platform: SoundPlatform;
  /** Persos du joueur à qui appartient le son (vide si le joueur n'est qu'en feat). */
  characters: SoundCharacter[];
  /** Perso principal quand le joueur n'est qu'en feat. */
  main: SoundCharacter | null;
  feats: SoundCharacter[];
  /** Noms des persos du joueur présents sur ce son. */
  persos: string[];
};

export type MusicPlayer = {
  id: string;
  pseudo: string;
  imageUrl: string | null;
  tracks: MusicTrack[];
};

/** Sons d'un joueur = sons de tous ses persos ; un son commun à plusieurs persos n'apparaît qu'une fois. */
const toTracks = (
  characters: {
    id: string;
    nom: string;
    sounds: { id: string; titre: string; artiste: string | null; url: string; platform: string | null }[];
  }[],
  feats: SoundFeats,
  featured: FeaturedSound[],
): MusicTrack[] => {
  const own = new Map(characters.map((c) => [c.id, c.nom]));
  const tracks = new Map<string, MusicTrack>();
  for (const c of characters) {
    for (const s of c.sounds) {
      const { key } = soundKey(s.url);
      const known = tracks.get(key);
      if (known) {
        if (!known.characters.some((x) => x.id === c.id)) {
          known.characters.push({ id: c.id, nom: c.nom });
          known.persos.push(c.nom);
        }
        continue;
      }
      const soundFeats = feats.get(s.id) ?? [];
      tracks.set(key, {
        id: s.id,
        titre: s.titre,
        artiste: s.artiste,
        url: s.url,
        platform: detectSoundPlatform(s.url, s.platform),
        characters: [{ id: c.id, nom: c.nom }],
        main: null,
        feats: soundFeats,
        persos: [c.nom, ...soundFeats.filter((f) => own.has(f.id)).map((f) => f.nom)],
      });
    }
  }
  for (const { characterId, sound: s, main } of featured) {
    const { key } = soundKey(s.url);
    if (!own.has(characterId) || tracks.has(key)) continue;
    const soundFeats = feats.get(s.id) ?? [];
    tracks.set(key, {
      id: s.id,
      titre: s.titre,
      artiste: s.artiste,
      url: s.url,
      platform: detectSoundPlatform(s.url, s.platform),
      characters: [],
      main,
      feats: soundFeats,
      persos: soundFeats.filter((f) => own.has(f.id)).map((f) => f.nom),
    });
  }
  return [...tracks.values()];
};

/** Musiques d'un joueur, y compris celles où ses persos sont en feat. */
export async function loadTracks(characters: Parameters<typeof toTracks>[0]): Promise<MusicTrack[]> {
  const featured = await loadFeaturedSounds(characters.map((c) => c.id));
  const feats = await loadSoundFeats([
    ...characters.flatMap((c) => c.sounds.map((s) => s.id)),
    ...featured.map((f) => f.sound.id),
  ]);
  return toTracks(characters, feats, featured);
}

async function loadMusicPlayers(): Promise<MusicPlayer[]> {
  try {
    const featured = await loadFeaturedSounds();
    const withSounds = {
      AND: [visibleCharacter, { OR: [{ sounds: { some: {} } }, { id: { in: featured.map((f) => f.characterId) } }] }],
    };
    const players = await prisma.player.findMany({
      where: { characters: { some: withSounds } },
      orderBy: { pseudo: "asc" },
      select: {
        id: true,
        pseudo: true,
        imageUrl: true,
        characters: {
          where: withSounds,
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
    const feats = await loadSoundFeats([
      ...players.flatMap((p) => p.characters.flatMap((c) => c.sounds.map((s) => s.id))),
      ...featured.map((f) => f.sound.id),
    ]);
    return players.map((p) => ({
      id: p.id,
      pseudo: p.pseudo.trim() || "Joueur",
      imageUrl: p.imageUrl,
      tracks: toTracks(p.characters, feats, featured),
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
