import { prisma } from "@/lib/db";
import { visibleCharacter } from "@/lib/hidden-characters";
import { detectSoundPlatform, soundKey } from "@/lib/media-embed";
import type { Prisma } from "@prisma/client";

// Un son partagé = le même lien présent sur plusieurs fiches (une ligne `Sound` par perso,
// chacun garde ainsi son propre ordre). Les fiches sont rapprochées par `soundKey`.

export type SoundCharacter = { id: string; nom: string };

/** Persos par son (clé = `soundKey`), triés par nom. */
export type SoundCharacters = Map<string, SoundCharacter[]>;

type Client = Pick<Prisma.TransactionClient, "sound">;

/** Lignes `Sound` pointant vers les mêmes morceaux que `urls`. */
async function findSameSounds(client: Client, urls: string[], where: Prisma.SoundWhereInput = {}) {
  const wanted = new Map(urls.map((u) => [soundKey(u).key, soundKey(u).needle]));
  if (!wanted.size) return [];
  const rows = await client.sound.findMany({
    where: {
      ...where,
      // Tri large en SQL (le lien contient l'identifiant), exact ensuite avec la clé.
      OR: [...new Set(wanted.values())].map((n) => ({ url: { contains: n, mode: "insensitive" as const } })),
    },
    select: { id: true, url: true, character: { select: { id: true, nom: true } } },
  });
  return rows.map((r) => ({ ...r, key: soundKey(r.url).key })).filter((r) => wanted.has(r.key));
}

/** Tous les persos qui ont ces sons. Les persos masqués sont exclus, sauf dans l'admin. */
export async function loadSoundCharacters(
  urls: string[],
  { includeHidden = false }: { includeHidden?: boolean } = {},
): Promise<SoundCharacters> {
  const rows = await findSameSounds(prisma, urls, includeHidden ? {} : { character: visibleCharacter });
  const map: SoundCharacters = new Map();
  for (const { key, character } of rows) {
    const list = map.get(key) ?? [];
    if (!list.some((c) => c.id === character.id)) list.push(character);
    map.set(key, list);
  }
  for (const list of map.values()) list.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  return map;
}

/** Les autres persos d'un son, sans ceux de `ownIds`. */
export const otherSoundCharacters = (map: SoundCharacters, url: string, ownIds: string[]): SoundCharacter[] =>
  (map.get(soundKey(url).key) ?? []).filter((c) => !ownIds.includes(c.id));

type SoundData = { titre: string; artiste: string | null; url: string };

/** Ajoute un son à la fin de la liste de chaque perso qui ne l'a pas déjà. */
export async function addSoundToCharacters(client: Client, characterIds: string[], sound: SoundData) {
  const ids = [...new Set(characterIds)];
  if (!ids.length) return;
  const existing = await findSameSounds(client, [sound.url], { characterId: { in: ids } });
  const have = new Set(existing.map((r) => r.character.id));
  for (const characterId of ids) {
    if (have.has(characterId)) continue;
    const last = await client.sound.aggregate({ where: { characterId }, _max: { ordre: true } });
    await client.sound.create({
      data: {
        characterId,
        titre: sound.titre,
        artiste: sound.artiste,
        url: sound.url,
        platform: detectSoundPlatform(sound.url),
        ordre: (last._max.ordre ?? -1) + 1,
      },
    });
  }
}

/**
 * Répercute l'édition d'un son sur les autres fiches : titre, artiste et lien mis à jour,
 * persos décochés retirés, nouveaux persos ajoutés.
 * `previousUrl` = lien avant édition ; null pour un son nouveau, qui ne retire donc personne.
 */
export async function syncSharedSound(
  client: Client,
  selfId: string,
  previousUrl: string | null,
  sound: SoundData,
  otherIds: string[],
) {
  const wanted = otherIds.filter((id) => id && id !== selfId);
  if (previousUrl) {
    const linked = await findSameSounds(client, [previousUrl], { characterId: { not: selfId } });
    const removed = linked.filter((r) => !wanted.includes(r.character.id)).map((r) => r.id);
    const kept = linked.filter((r) => wanted.includes(r.character.id)).map((r) => r.id);
    if (removed.length) await client.sound.deleteMany({ where: { id: { in: removed } } });
    if (kept.length)
      await client.sound.updateMany({
        where: { id: { in: kept } },
        data: {
          titre: sound.titre,
          artiste: sound.artiste,
          url: sound.url,
          platform: detectSoundPlatform(sound.url),
        },
      });
  }
  await addSoundToCharacters(client, wanted, sound);
}
