import { prisma } from "@/lib/db";
import { visibleCharacter } from "@/lib/hidden-characters";
import { detectSoundPlatform, soundKey } from "@/lib/media-embed";
import type { Prisma } from "@prisma/client";

// Un son = une seule ligne `Sound`, sur la fiche du perso principal. Les persos en feat sont dans
// `SoundFeat` : le son s'affiche aussi sur leur fiche, mais ne se modifie que sur celle du principal.

export type SoundCharacter = { id: string; nom: string };

/** Persos en feat par id de son, triés par nom. */
export type SoundFeats = Map<string, SoundCharacter[]>;

type Client = Pick<Prisma.TransactionClient, "sound" | "soundFeat">;
type Visibility = { includeHidden?: boolean };

/** Persos en feat de ces sons. Vide tant que la table n'existe pas. */
export async function loadSoundFeats(soundIds: string[], { includeHidden = false }: Visibility = {}): Promise<SoundFeats> {
  const map: SoundFeats = new Map();
  if (!soundIds.length) return map;
  const rows = await prisma.soundFeat
    .findMany({
      where: { soundId: { in: soundIds }, ...(includeHidden ? {} : { character: visibleCharacter }) },
      orderBy: { character: { nom: "asc" } },
      select: { soundId: true, character: { select: { id: true, nom: true } } },
    })
    .catch(() => []);
  for (const r of rows) map.set(r.soundId, [...(map.get(r.soundId) ?? []), r.character]);
  return map;
}

/** Sons où un perso est en feat, avec le perso principal. Sans `characterIds` : tous les persos. */
export async function loadFeaturedSounds(characterIds?: string[], { includeHidden = false }: Visibility = {}) {
  const visible = includeHidden ? {} : { character: visibleCharacter };
  const rows = await prisma.soundFeat
    .findMany({
      where: { ...visible, ...(characterIds ? { characterId: { in: characterIds } } : {}), sound: visible },
      orderBy: { sound: { createdAt: "asc" } },
      select: {
        characterId: true,
        sound: {
          select: {
            id: true,
            titre: true,
            artiste: true,
            url: true,
            platform: true,
            character: { select: { id: true, nom: true } },
          },
        },
      },
    })
    .catch(() => []);
  return rows.map(({ characterId, sound: { character: main, ...sound } }) => ({ characterId, sound, main }));
}

export type FeaturedSound = Awaited<ReturnType<typeof loadFeaturedSounds>>[number];

/** Lignes pointant vers les mêmes morceaux que `urls`, quelle que soit la forme du lien. */
async function findSameSounds(client: Client, urls: string[], where: Prisma.SoundWhereInput) {
  const wanted = new Map(urls.map((u) => [soundKey(u).key, soundKey(u).needle]));
  if (!wanted.size) return [];
  const rows = await client.sound.findMany({
    where: {
      AND: [
        where,
        // Tri large en SQL (le lien contient l'identifiant), exact ensuite avec la clé.
        { OR: [...new Set(wanted.values())].map((n) => ({ url: { contains: n, mode: "insensitive" as const } })) },
      ],
    },
    select: { id: true, url: true, character: { select: { id: true, nom: true } } },
  });
  return rows.map((r) => ({ ...r, key: soundKey(r.url).key })).filter((r) => wanted.has(r.key));
}

/** Autres fiches qui ont leur propre ligne pour ces morceaux (doublons à passer en feat), par `soundKey`. */
export async function loadDuplicateOwners(urls: string[], selfId: string): Promise<Map<string, SoundCharacter[]>> {
  const map = new Map<string, SoundCharacter[]>();
  for (const { key, character } of await findSameSounds(prisma, urls, { characterId: { not: selfId } })) {
    const list = map.get(key) ?? [];
    if (!list.some((c) => c.id === character.id)) map.set(key, [...list, character]);
  }
  return map;
}

export type SoundEdit = {
  /** Son existant ; absent ou inconnu = nouveau son. */
  id?: string;
  titre: string;
  artiste: string | null;
  url: string;
  /** Persos en feat ; undefined = ne pas y toucher. */
  featIds?: string[];
};

/**
 * Enregistre la liste de sons d'un perso, dans l'ordre. Les lignes existantes sont mises à jour
 * (et non recréées) pour garder leurs feats. Un perso passé en feat perd sa propre ligne du même morceau.
 * `currentFeats` : à charger avant la transaction (une table absente la ferait échouer).
 */
export async function saveCharacterSounds(
  client: Client,
  characterId: string,
  sounds: SoundEdit[],
  currentFeats: SoundFeats = new Map(),
) {
  const existing = await client.sound.findMany({ where: { characterId }, select: { id: true } });
  const known = new Set(existing.map((s) => s.id));
  const kept = sounds.flatMap((s) => (s.id && known.has(s.id) ? [s.id] : []));
  await client.sound.deleteMany({ where: { characterId, id: { notIn: kept } } });

  for (const [ordre, s] of sounds.entries()) {
    const url = s.url.trim();
    const data = {
      titre: s.titre.trim(),
      artiste: s.artiste?.trim() || null,
      url,
      platform: detectSoundPlatform(url),
      ordre,
    };
    const { id: soundId } =
      s.id && known.has(s.id)
        ? await client.sound.update({ where: { id: s.id }, data, select: { id: true } })
        : await client.sound.create({ data: { ...data, characterId }, select: { id: true } });

    if (!s.featIds) continue;
    const wanted = [...new Set(s.featIds)].filter((id) => id && id !== characterId);
    const current = (currentFeats.get(soundId) ?? []).map((c) => c.id);
    const removed = current.filter((id) => !wanted.includes(id));
    if (removed.length) await client.soundFeat.deleteMany({ where: { soundId, characterId: { in: removed } } });
    if (!wanted.length) continue;
    await client.soundFeat.createMany({
      data: wanted.map((id) => ({ soundId, characterId: id })),
      skipDuplicates: true,
    });
    const duplicates = await findSameSounds(client, [url], { characterId: { in: wanted } });
    if (duplicates.length) await client.sound.deleteMany({ where: { id: { in: duplicates.map((d) => d.id) } } });
  }
}

/**
 * Musique proposée puis acceptée : ajoutée à la fin de la liste du perso principal, sauf s'il l'a déjà
 * (en principal ou en feat). Les feats qui ont déjà leur propre ligne de ce morceau sont laissés tels quels.
 */
export async function addProposedSound(client: Client, characterId: string, sound: SoundEdit) {
  const [known] = await findSameSounds(client, [sound.url], {
    OR: [{ characterId }, { feats: { some: { characterId } } }],
  });
  let target = known && { id: known.id, ownerId: known.character.id };
  if (!target) {
    const last = await client.sound.aggregate({ where: { characterId }, _max: { ordre: true } });
    const created = await client.sound.create({
      data: {
        characterId,
        titre: sound.titre,
        artiste: sound.artiste,
        url: sound.url,
        platform: detectSoundPlatform(sound.url),
        ordre: (last._max.ordre ?? -1) + 1,
      },
      select: { id: true },
    });
    target = { id: created.id, ownerId: characterId };
  }
  const { id: soundId, ownerId } = target;
  const wanted = (sound.featIds ?? []).filter((id) => id !== ownerId);
  if (!wanted.length) return;
  const own = await findSameSounds(client, [sound.url], { characterId: { in: wanted } });
  await client.soundFeat.createMany({
    data: wanted.filter((id) => !own.some((r) => r.character.id === id)).map((id) => ({ soundId, characterId: id })),
    skipDuplicates: true,
  });
}
