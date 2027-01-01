import { visibleCharacter } from "@/lib/hidden-characters";
import { Character, Groupe, parseRediffusions, Player, Version, prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { versionRank } from "@/lib/version-rank";
import { loadActeurGroups } from "@/lib/acteurs";
import { etatAffiche } from "@/lib/etat-vie";

type CharacterWithRelations = Prisma.CharacterGetPayload<{
  include: {
    player: true;
    versions: true;
    groupes: { include: { groupe: true } };
    relationsA: {
      include: {
        personnageB: { include: { player: true; groupes: { include: { groupe: true } } } };
      };
    };
    relationsB: {
      include: {
        personnageA: { include: { player: true; groupes: { include: { groupe: true } } } };
      };
    };
  };
}>;

export type WikiData = {
  versions: Version[];
  players: Player[];
  characters: Character[];
  groupes: Groupe[];
  counts: Record<string, number>;
  totalRelations: number;
};

const normalizeReseaux = (value: Prisma.JsonValue): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
};

const normalizeGroupes = (
  groupes: { id: string; slug: string; nom: string; color: string | null }[],
) =>
  groupes.map((g) => ({ id: g.id, slug: g.slug, nom: g.nom, color: g.color }));

// ─── Compatibilité avec le schéma de la refonte ─────────────────────────────
// Les pages publiques attendent encore une version unique et une liste de groupes :
// on prend la version la plus récente et les groupes des appartenances (sans doublon).
type MembershipWithGroupe = { groupe: { id: string; slug: string; nom: string; color: string | null } };

const membershipGroupes = (list: MembershipWithGroupe[]) => {
  const seen = new Map<string, MembershipWithGroupe["groupe"]>();
  for (const m of list) seen.set(m.groupe.id, m.groupe);
  return normalizeGroupes([...seen.values()]);
};

const latestVersion = <V extends { id: string }>(versions: V[]): V | null =>
  [...versions].sort((a, b) => versionRank(a.id) - versionRank(b.id)).at(-1) ?? null;

export const buildCurrentVersion = <
  V extends { id: string; label: string; color: string | null; description: string | null },
>(
  versions: V[],
) => buildVersionSummary(latestVersion(versions));

export const buildCurrentGroupes = membershipGroupes;

const buildPlayerSummary = (
  player: {
    id: string;
    pseudo: string;
    stream: boolean;
    chaines: string[];
    reseaux: Prisma.JsonValue;
    badges: string[];
  } | null,
) =>
  player
    ? {
        id: player.id,
        pseudo: player.pseudo,
        stream: player.stream,
        chaines: player.chaines,
        reseaux: normalizeReseaux(player.reseaux),
        badges: player.badges,
      }
    : null;

const buildVersionSummary = (
  version: {
    id: string;
    label: string;
    color: string | null;
    description: string | null;
  } | null,
) =>
  version
    ? {
        id: version.id,
        label: version.label,
        color: version.color,
        description: version.description,
      }
    : null;

const emptyWikiData: WikiData = {
  versions: [],
  players: [],
  characters: [],
  groupes: [],
  counts: {},
  totalRelations: 0,
};

// Payload léger (sans le détail des relations) utilisé par les pages publiques :
// avec le détail complet, le JSON dépasse la limite de 2 Mo du data cache de
// Next.js et unstable_cache refuse silencieusement de le mettre en cache.
export async function fetchWikiData(): Promise<WikiData> {
  try {
    const [versions, players, characters, groupes, acteurGroups, photos] = await Promise.all([
      prisma.version.findMany({ orderBy: { id: "asc" } }),
      prisma.player.findMany({ orderBy: { pseudo: "asc" } }),
      prisma.character.findMany({
        where: visibleCharacter,
        orderBy: { nom: "asc" },
        include: {
          player: true,
          versions: true,
          groupes: { include: { groupe: true }, orderBy: { ordre: "asc" } },
          _count: { select: { relationsA: true, relationsB: true } },
        },
      }),
      prisma.groupe.findMany({
        orderBy: { nom: "asc" },
        include: { members: { where: { character: visibleCharacter }, select: { characterId: true, versionId: true } } },
      }),
      loadActeurGroups(),
      // Table absente tant que la migration n'est pas appliquée.
      prisma.groupePhoto.findMany().catch(() => []),
    ]);
    const photoOf = new Map(photos.map((p) => [p.groupeId, p.imageUrl]));

    const normalizedVersions = versions.map((version) => ({
      ...version,
      createdAt: version.createdAt.toISOString(),
      dateDebut: version.dateDebut?.toISOString() ?? null,
      dateFin: version.dateFin?.toISOString() ?? null,
    }));

    const normalizedPlayers = players.map((player) => ({
      ...player,
      createdAt: player.createdAt.toISOString(),
      reseaux: normalizeReseaux(player.reseaux),
    }));

    // Fiches d'un même personnage (« Autre acteur ») : la plus ancienne est
    // montrée en priorité dans la liste, avec les pseudos de tous les acteurs.
    const visibleById = new Map(characters.map((c) => [c.id, c]));
    const acteurInfo = (id: string) => {
      const members = (acteurGroups.get(id) ?? [])
        .map((m) => visibleById.get(m))
        .filter((m): m is NonNullable<typeof m> => !!m)
        .sort(
          (a, b) =>
            a.createdAt.getTime() - b.createdAt.getTime() ||
            a.id.localeCompare(b.id),
        );
      if (members.length < 2) return {};
      return {
        acteurs: [
          ...new Set(members.map((m) => m.player?.pseudo.trim() || "Inconnu")),
        ],
        acteurPrincipalId: members[0].id,
      };
    };

    const currentVersionId = versions.find((v) => v.enCours)?.id ?? null;
    const enrichedCharacters = characters.map((character) => ({
      ...character,
      ...acteurInfo(character.id),
      etat: etatAffiche(character.etatVie, character.versions.map((v) => v.id), currentVersionId),
      createdAt: character.createdAt.toISOString(),
      lienReddifs: parseRediffusions(character.lienReddifs),
      player: buildPlayerSummary(character.player),
      version: buildVersionSummary(latestVersion(character.versions)),
      versionId: latestVersion(character.versions)?.id ?? null,
      groupes: membershipGroupes(character.groupes),
      relations: [],
      imageUrl: character.imageUrl,
    })) as Character[];

    const counts: Record<string, number> = {};
    characters.forEach((character) => {
      for (const v of character.versions) counts[v.id] = (counts[v.id] || 0) + 1;
    });

    const totalRelations = characters.reduce(
      (accumulator, character) =>
        accumulator +
        character._count.relationsA +
        character._count.relationsB,
      0,
    );

    return {
      versions: normalizedVersions,
      players: normalizedPlayers,
      characters: enrichedCharacters,
      groupes: groupes.map(({ members, ...g }) => ({
        ...g,
        createdAt: g.createdAt.toISOString(),
        photoUrl: photoOf.get(g.id) ?? null,
        membersCount: new Set(members.map((m) => m.characterId)).size,
        // Une appartenance n'a qu'une ligne par perso, groupe et version, sauf doublon : on compte les persos.
        membersByVersion: Object.fromEntries(
          [...new Set(members.map((m) => m.versionId).filter((v): v is string => !!v))].map((v) => [
            v,
            new Set(members.filter((m) => m.versionId === v).map((m) => m.characterId)).size,
          ]),
        ),
        // Versions où le groupe a eu des membres (filtre « Version » de l'Explorer).
        versionIds: [
          ...new Set(members.map((m) => m.versionId).filter((v): v is string => !!v)),
        ],
      })),
      counts,
      totalRelations,
    };
  } catch (error) {
    console.error("Failed to load wiki data", error);
    // En local, on montre l'erreur au lieu d'une page sans aucun perso.
    if (process.env.NODE_ENV === "development") throw error;
    return emptyWikiData;
  }
}

// Payload complet (avec le détail des relations par personnage), utilisé
// uniquement par l'admin. Non mis en cache via unstable_cache pour ne pas
// heurter la même limite de taille : /api/data est déjà appelée sans cache
// HTTP (cache: "no-store") et sert un usage à faible trafic.
export async function fetchWikiDataWithRelations(): Promise<WikiData> {
  try {
    const [versions, players, characters, groupes] = await Promise.all([
      prisma.version.findMany({ orderBy: { id: "asc" } }),
      prisma.player.findMany({ orderBy: { pseudo: "asc" } }),
      prisma.character.findMany({
        orderBy: { nom: "asc" },
        include: {
          player: true,
          versions: true,
          groupes: { include: { groupe: true }, orderBy: { ordre: "asc" } },
          relationsA: {
            include: {
              personnageB: { include: { player: true, groupes: { include: { groupe: true }, orderBy: { ordre: "asc" } } } },
            },
          },
          relationsB: {
            include: {
              personnageA: { include: { player: true, groupes: { include: { groupe: true }, orderBy: { ordre: "asc" } } } },
            },
          },
        },
      }),
      prisma.groupe.findMany({ orderBy: { nom: "asc" } }),
    ]);

    const normalizedVersions = versions.map((version) => ({
      ...version,
      createdAt: version.createdAt.toISOString(),
      dateDebut: version.dateDebut?.toISOString() ?? null,
      dateFin: version.dateFin?.toISOString() ?? null,
    }));

    const normalizedPlayers = players.map((player) => ({
      ...player,
      createdAt: player.createdAt.toISOString(),
      reseaux: normalizeReseaux(player.reseaux),
    }));

    const enrichedCharacters = characters.map(
      (character: CharacterWithRelations) => {
        const relations = [
          ...character.relationsA.map((relation) => ({
            id: relation.id,
            type_relation: relation.typeRelation,
            linked: {
              id: relation.personnageB.id,
              nom: relation.personnageB.nom,
              role: relation.personnageB.role,
              groupes: membershipGroupes(relation.personnageB.groupes),
              imageUrl: relation.personnageB.imageUrl,
              player_pseudo: relation.personnageB.player?.pseudo ?? null,
            },
          })),
          ...character.relationsB.map((relation) => ({
            id: relation.id,
            type_relation: relation.typeRelationInverse,
            linked: {
              id: relation.personnageA.id,
              nom: relation.personnageA.nom,
              role: relation.personnageA.role,
              groupes: membershipGroupes(relation.personnageA.groupes),
              imageUrl: relation.personnageA.imageUrl,
              player_pseudo: relation.personnageA.player?.pseudo ?? null,
            },
          })),
        ];

        return {
          ...character,
          createdAt: character.createdAt.toISOString(),
          lienReddifs: parseRediffusions(character.lienReddifs),
          player: buildPlayerSummary(character.player),
          version: buildVersionSummary(latestVersion(character.versions)),
      versionId: latestVersion(character.versions)?.id ?? null,
          groupes: membershipGroupes(character.groupes),
          relations,
          imageUrl: character.imageUrl,
        } as Character;
      },
    );

    const counts: Record<string, number> = {};
    characters.forEach((character) => {
      for (const v of character.versions) counts[v.id] = (counts[v.id] || 0) + 1;
    });

    const totalRelations = enrichedCharacters.reduce(
      (accumulator, character) =>
        accumulator + (character.relations?.length || 0),
      0,
    );

    return {
      versions: normalizedVersions,
      players: normalizedPlayers,
      characters: enrichedCharacters,
      groupes: groupes.map((g) => ({
        ...g,
        createdAt: g.createdAt.toISOString(),
      })),
      counts,
      totalRelations,
    };
  } catch (error) {
    console.error("Failed to load wiki data", error);
    return emptyWikiData;
  }
}

export const getCharacterById = unstable_cache(
  async (id: string) => {
    const character = await prisma.character.findUnique({
      where: { id },
      include: {
        player: true,
        versions: true,
        groupes: { include: { groupe: true }, orderBy: { ordre: "asc" } },
        relationsA: {
          include: {
            personnageB: { include: { player: true, groupes: { include: { groupe: true }, orderBy: { ordre: "asc" } } } },
          },
        },
        relationsB: {
          include: {
            personnageA: { include: { player: true, groupes: { include: { groupe: true }, orderBy: { ordre: "asc" } } } },
          },
        },
      },
    });

    if (!character) return null;

    return {
      ...character,
      createdAt: character.createdAt.toISOString(),
      lienReddifs: parseRediffusions(character.lienReddifs),
      player: buildPlayerSummary(character.player),
      version: buildVersionSummary(latestVersion(character.versions)),
      versionId: latestVersion(character.versions)?.id ?? null,
      groupes: membershipGroupes(character.groupes),
      relations: [
        ...character.relationsA.map((r) => ({
          id: r.id,
          type_relation: r.typeRelation,
          linked: {
            id: r.personnageB.id,
            nom: r.personnageB.nom,
            role: r.personnageB.role,
            groupes: membershipGroupes(r.personnageB.groupes),
            player_pseudo: r.personnageB.player?.pseudo ?? null,
            imageUrl: r.personnageB.imageUrl ?? null,
          },
        })),
        ...character.relationsB.map((r) => ({
          id: r.id,
          type_relation: r.typeRelationInverse,
          linked: {
            id: r.personnageA.id,
            nom: r.personnageA.nom,
            role: r.personnageA.role,
            groupes: membershipGroupes(r.personnageA.groupes),
            player_pseudo: r.personnageA.player?.pseudo ?? null,
            imageUrl: r.personnageA.imageUrl ?? null,
          },
        })),
      ],
    } as Character;
  },
  ["character-by-id"],
  { revalidate: 300, tags: ["wiki-data"] },
);

export const getCharactersByPlayerId = unstable_cache(
  async (playerId: string) => {
    const chars = await prisma.character.findMany({
      where: { playerId, ...visibleCharacter },
      include: { player: true, versions: true, groupes: { include: { groupe: true }, orderBy: { ordre: "asc" } } },
      orderBy: { nom: "asc" },
    });

    return chars.map((c) => ({
      ...c,
      createdAt: c.createdAt.toISOString(),
      lienReddifs: parseRediffusions(c.lienReddifs),
      player: buildPlayerSummary(c.player),
      version: buildVersionSummary(latestVersion(c.versions)),
      versionId: latestVersion(c.versions)?.id ?? null,
      groupes: membershipGroupes(c.groupes),
      relations: [],
    })) as Character[];
  },
  ["characters-by-player"],
  { revalidate: 300, tags: ["wiki-data"] },
);

// Non mis en cache via unstable_cache : le payload dépasse la limite de 2 Mo
// du data cache de Next.js. Les pages appelantes gèrent leur propre
// revalidation (export const revalidate = ...) le cas échéant.
export const getWikiData = fetchWikiData;
