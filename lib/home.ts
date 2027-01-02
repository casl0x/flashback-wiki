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
  /** Persos tirés au hasard parmi ceux qui ont une photo ; l'accueil en montre trois, choisis à chaque visite. */
  faces: { id: string; nom: string; imageUrl: string }[];
};

/** Taille du tirage envoyé au navigateur pour chaque version. */
const POOL = 15;

function draw<T>(list: T[], count: number): T[] {
  const rest = [...list];
  return Array.from({ length: Math.min(count, rest.length) }, () => rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
}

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
    },
  });

  return versions.map((v) => ({
    id: v.id,
    label: v.label,
    color: v.color,
    description: v.description,
    enCours: v.enCours,
    count: v._count.characters,
    faces: draw(
      characters.filter((c) => c.versions.some((x) => x.id === v.id)),
      POOL,
    ).map((c) => ({ id: c.id, nom: c.nom, imageUrl: c.imageUrl! })),
  }));
}

/** Versions de l'accueil (héros et « Rembobiner »), dans l'ordre de l'admin. */
export const getHomeVersions = unstable_cache(loadHomeVersions, ["home-versions-v2"], {
  revalidate: 300,
  tags: ["wiki-data"],
});

/** Dernier événement du lore : le plus récent de la dernière version qui en a. */
export async function getLastEpisode(): Promise<{ version: string; event: LoreEventView } | null> {
  const versions = await getLoreByVersion();
  for (const v of [...versions].reverse()) {
    const event = v.events.at(-1);
    if (event) return { version: v.id, event };
  }
  return null;
}
