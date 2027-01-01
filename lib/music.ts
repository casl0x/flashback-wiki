import { visibleCharacter } from "@/lib/hidden-characters";
import { prisma } from "@/lib/db";
import { detectSoundPlatform, soundKey, type SoundPlatform } from "@/lib/media-embed";
import { loadFeaturedSounds, loadSoundFeats, type FeaturedSound, type SoundCharacter, type SoundFeats } from "@/lib/sound-feats";
import { versionRank } from "@/lib/version-rank";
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

/** Un son de la page Musiques, avec de quoi habiller la platine. */
export type MusicItem = {
  key: string;
  titre: string;
  artiste: string | null;
  url: string;
  platform: SoundPlatform;
  characters: SoundCharacter[];
  players: { id: string; pseudo: string }[];
  /** Photo et couleur du premier perso lié. */
  imageUrl: string | null;
  color: string | null;
};

/** Tous les sons du wiki, un son commun à plusieurs joueurs n'apparaissant qu'une fois. */
async function loadMusicItems(): Promise<MusicItem[]> {
  const items = new Map<string, MusicItem>();
  for (const p of await loadMusicPlayers()) {
    for (const t of p.tracks) {
      const { key } = soundKey(t.url);
      const known = items.get(key);
      const characters = [...(t.main ? [t.main] : t.characters), ...t.feats];
      if (known) {
        if (!known.players.some((x) => x.id === p.id)) known.players.push({ id: p.id, pseudo: p.pseudo });
        for (const c of characters) if (!known.characters.some((x) => x.id === c.id)) known.characters.push(c);
        continue;
      }
      items.set(key, {
        key,
        titre: t.titre,
        artiste: t.artiste,
        url: t.url,
        platform: t.platform,
        characters,
        players: [{ id: p.id, pseudo: p.pseudo }],
        imageUrl: null,
        color: null,
      });
    }
  }
  const list = [...items.values()];
  const faces = await prisma.character
    .findMany({
      where: { id: { in: list.flatMap((t) => t.characters.map((c) => c.id)) } },
      select: { id: true, imageUrl: true, versions: { select: { id: true, color: true } } },
    })
    .catch(() => []);
  const byId = new Map(faces.map((f) => [f.id, f]));
  return list.map((t) => {
    const face = byId.get(t.characters[0]?.id ?? "");
    const version = face && [...face.versions].sort((a, b) => versionRank(a.id) - versionRank(b.id)).at(-1);
    return { ...t, imageUrl: face?.imageUrl || null, color: version?.color ?? null };
  });
}

export const getMusicItems = unstable_cache(loadMusicItems, ["music-items"], {
  revalidate: 300,
  tags: ["wiki-data"],
});
