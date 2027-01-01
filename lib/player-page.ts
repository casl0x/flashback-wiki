import { visibleCharacter } from "@/lib/hidden-characters";
import type { EtatVie, VersionTag } from "@/lib/character-page";
import { prisma, withDbRetry } from "@/lib/db";
import { loadTracks, type MusicTrack } from "@/lib/music";
import { toPlayerChannel, type PlayerChannel } from "@/lib/utils";
import { versionRank } from "@/lib/version-rank";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { etatAffiche, type EtatAffiche } from "@/lib/etat-vie";
import { getCurrentVersionId } from "@/lib/current-version";

export type { EtatVie, VersionTag };

const NONE = "__none__";

// ─── Liste des joueurs (page /joueurs) ───────────────────────────────────────

export type PlayerListItem = {
  id: string;
  pseudo: string;
  chaines: PlayerChannel[];
  badges: string[];
  imageUrl: string | null;
  characterCount: number;
  /** Ses persos les plus récents (trois au plus), pour les vignettes de la liste. */
  characters: { id: string; nom: string; imageUrl: string | null; color: string | null; etatVie: EtatVie }[];
};

async function loadPlayersList(): Promise<PlayerListItem[]> {
  // Une erreur de base remonte (au lieu d'une liste vide mise en cache 5 min).
  const players = await withDbRetry("Failed to load players list", () =>
    prisma.player.findMany({
      orderBy: { pseudo: "asc" },
      include: {
        characters: {
          where: visibleCharacter,
          select: {
            id: true,
            nom: true,
            imageUrl: true,
            etatVie: true,
            versions: { select: { id: true, color: true } },
          },
        },
      },
    }),
  );

  return players.map((p) => ({
    id: p.id,
    pseudo: p.pseudo.trim() || "Joueur",
    chaines: p.chaines.map(toPlayerChannel),
    badges: p.badges,
    imageUrl: p.imageUrl,
    characterCount: p.characters.length,
    characters: p.characters
      .map((c) => {
        const v = [...c.versions].sort((a, b) => versionRank(a.id) - versionRank(b.id)).at(-1);
        return {
          id: c.id,
          nom: c.nom,
          imageUrl: c.imageUrl,
          color: v?.color ?? null,
          etatVie: c.etatVie as EtatVie,
          rank: versionRank(v?.id),
        };
      })
      .sort((a, b) => b.rank - a.rank || Number(!!b.imageUrl) - Number(!!a.imageUrl) || a.nom.localeCompare(b.nom, "fr"))
      .slice(0, 3)
      .map(({ rank: _rank, ...c }) => c),
  }));
}

export const getPlayersList = unstable_cache(loadPlayersList, ["players-list-v3"], {
  revalidate: 300,
  tags: ["wiki-data"],
});

// ─── Fiche joueur (page /joueurs/[id]) ───────────────────────────────────────

export type PlayerCharacterCard = {
  id: string;
  nom: string;
  imageUrl: string | null;
  etatVie: EtatVie;
  /** État affiché : « Inactif » si le perso en vie n'est pas dans la version en cours. */
  etat: EtatAffiche;
  // "grade · groupe" de l'appartenance pour cette version, sinon le métier.
  subtitle: string | null;
};

export type PlayerVersionRow = {
  key: string;
  version: VersionTag | null;
  characters: PlayerCharacterCard[];
};

export type PlayerBannerCharacter = {
  id: string;
  imageUrl: string | null;
  etatVie: EtatVie;
  version: VersionTag | null;
};

export type PlayerPageData = {
  id: string;
  pseudo: string;
  chaines: PlayerChannel[];
  reseaux: Record<string, string>;
  badges: string[];
  imageUrl: string | null;
  characterCount: number;
  versionCount: number;
  rows: PlayerVersionRow[];
  bannerCharacters: PlayerBannerCharacter[];
  tracks: MusicTrack[];
};

const toVersionTag = (v: {
  id: string;
  label: string;
  color: string;
}): VersionTag => ({ id: v.id, label: v.label, color: v.color });

const normalizeReseaux = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === "string" && entry[1] !== "",
    ),
  );
};

async function loadPlayerPage(id: string): Promise<PlayerPageData | null> {
  // `null` = joueur réellement introuvable (404) ; une erreur de base remonte.
  return withDbRetry("Failed to load player page", () => loadPlayerPageUnsafe(id));
}

async function loadPlayerPageUnsafe(id: string): Promise<PlayerPageData | null> {
  const currentVersionId = await getCurrentVersionId();
  const p = await prisma.player.findUnique({
    where: { id },
    // Une seule requête SQL (jointures) : moins de connexions du pool utilisées.
    relationLoadStrategy: "join",
    include: {
      characters: {
        where: visibleCharacter,
        orderBy: { nom: "asc" },
        include: {
          versions: true,
          sounds: { orderBy: [{ ordre: "asc" }, { createdAt: "asc" }] },
          groupes: { include: { groupe: true, grade: true } },
        },
      },
    },
  });

  if (!p) return null;

  const rows = new Map<string, PlayerVersionRow>();
  const versionIds = new Set<string>();

  for (const c of p.characters) {
    const versions = c.versions.length ? c.versions : [null];
    for (const v of versions) {
      const key = v ? v.id : NONE;
      if (!rows.has(key)) {
        rows.set(key, { key, version: v ? toVersionTag(v) : null, characters: [] });
      }
      if (v) versionIds.add(v.id);

      const last = c.groupes
        .filter((m) => (v ? m.versionId === v.id : m.versionId === null))
        .sort((a, b) => a.ordre - b.ordre)
        .at(-1);
      const subtitle = last
        ? last.grade
          ? `${last.grade.nom}, ${last.groupe.nom}`
          : last.groupe.nom
        : null;

      rows.get(key)!.characters.push({
        id: c.id,
        nom: c.nom,
        imageUrl: c.imageUrl,
        etatVie: c.etatVie as EtatVie,
        etat: etatAffiche(c.etatVie, c.versions.map((x) => x.id), currentVersionId),
        subtitle,
      });
    }
  }

  const rankFor = (key: string) => (key === NONE ? -1 : versionRank(key));
  const sortedRows = [...rows.values()]
    .map((r) => ({
      ...r,
      characters: [...r.characters].sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
    }))
    .sort((a, b) => rankFor(b.key) - rankFor(a.key));

  const byCharacterId = new Map<string, (typeof p.characters)[number]>();
  for (const c of p.characters) byCharacterId.set(c.id, c);

  const bannerCharacters: PlayerBannerCharacter[] = [...byCharacterId.values()]
    .filter((c) => c.imageUrl)
    .map((c) => {
      const v = [...c.versions].sort((a, b) => versionRank(a.id) - versionRank(b.id)).at(-1);
      return {
        id: c.id,
        imageUrl: c.imageUrl,
        etatVie: c.etatVie as EtatVie,
        version: v ? toVersionTag(v) : null,
      };
    })
    .sort((a, b) => versionRank(b.version?.id) - versionRank(a.version?.id))
    .slice(0, 6);

  return {
    id: p.id,
    pseudo: p.pseudo.trim() || "Joueur",
    chaines: p.chaines.map(toPlayerChannel),
    reseaux: normalizeReseaux(p.reseaux),
    badges: p.badges,
    imageUrl: p.imageUrl,
    characterCount: p.characters.length,
    versionCount: versionIds.size,
    rows: sortedRows,
    bannerCharacters,
    tracks: await loadTracks(p.characters),
  };
}

// `cache` (React) : partagé entre generateMetadata et la page (une seule lecture par requête).
export const getPlayerPage = cache(
  unstable_cache(loadPlayerPage, ["player-page-v3"], {
    revalidate: 300,
    tags: ["wiki-data"],
  }),
);

export { cloudinaryUrl, initials } from "@/lib/cloudinary";
