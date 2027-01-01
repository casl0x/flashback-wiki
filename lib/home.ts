import { prisma } from "@/lib/db";
import { visibleCharacter } from "@/lib/hidden-characters";
import { getLoreByVersion, type LoreEventView } from "@/lib/lore";
import { unstable_cache } from "next/cache";

export type HomeVersion = {
  id: string;
  label: string;
  color: string;
  description: string | null;
  count: number;
  enCours: boolean;
  /** Trois persos en vitrine : ceux dont la fiche est la plus reliée, avec une photo. */
  faces: { id: string; nom: string; imageUrl: string }[];
};

async function loadHomeVersions(): Promise<HomeVersion[]> {
  const versions = await prisma.version.findMany({
    orderBy: [{ ordre: "asc" }, { id: "asc" }],
    select: {
      id: true,
      label: true,
      color: true,
      description: true,
      enCours: true,
      _count: { select: { characters: { where: visibleCharacter } } },
    },
  });
  const characters = await prisma.character.findMany({
    where: { AND: [visibleCharacter, { imageUrl: { not: null } }, { imageUrl: { not: "" } }] },
    select: {
      id: true,
      nom: true,
      imageUrl: true,
      versions: { select: { id: true } },
      _count: { select: { relationsA: true, relationsB: true, loreEvents: true, groupes: true } },
    },
  });
  const weight = (c: (typeof characters)[number]) =>
    c._count.relationsA + c._count.relationsB + c._count.loreEvents * 3 + c._count.groupes;
  const ranked = [...characters].sort((a, b) => weight(b) - weight(a) || a.nom.localeCompare(b.nom, "fr"));

  return versions.map((v) => ({
    id: v.id,
    label: v.label,
    color: v.color,
    description: v.description,
    enCours: v.enCours,
    count: v._count.characters,
    faces: ranked
      .filter((c) => c.versions.some((x) => x.id === v.id))
      .slice(0, 3)
      .map((c) => ({ id: c.id, nom: c.nom, imageUrl: c.imageUrl! })),
  }));
}

/** Versions de l'accueil (héros et « Rembobiner »), dans l'ordre de l'admin. */
export const getHomeVersions = unstable_cache(loadHomeVersions, ["home-versions"], {
  revalidate: 300,
  tags: ["wiki-data"],
});

/** Dernier événement du lore : le plus récent de la dernière version qui en a. */
export async function getLastEpisode(): Promise<{ version: string; event: LoreEventView } | null> {
  const versions = await getLoreByVersion();
  for (const v of [...versions].reverse()) {
    const event = v.events.filter((e) => e.kind === "EVENT").at(-1);
    if (event) return { version: v.id, event };
  }
  return null;
}
