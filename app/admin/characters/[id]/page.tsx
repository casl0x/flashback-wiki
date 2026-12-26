import { parseRediffusions, prisma } from "@/lib/db";
import { soundKey } from "@/lib/media-embed";
import { loadDuplicateOwners, loadFeaturedSounds, loadSoundFeats } from "@/lib/sound-feats";
import { versionRank } from "@/lib/version-rank";
import { notFound } from "next/navigation";
import CharacterEditor, { type EditorCharacter } from "./CharacterEditor";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ player?: string; back?: string }>;
};

export default async function EditCharacterPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { player, back } = await searchParams;
  const isNew = id === "new";

  const [c, players, versions, groupes, characters, sectionRows, memberSections, actuels] = await Promise.all([
    isNew
      ? null
      : prisma.character.findUnique({
          where: { id },
          include: {
            versions: { select: { id: true } },
            groupes: { orderBy: { ordre: "asc" } },
            sounds: { orderBy: { ordre: "asc" } },
            relationsA: true,
            relationsB: true,
          },
        }),
    prisma.player.findMany({ orderBy: { pseudo: "asc" }, select: { id: true, pseudo: true } }),
    prisma.version.findMany({ orderBy: [{ ordre: "asc" }, { id: "asc" }], select: { id: true, label: true, color: true } }),
    prisma.groupe.findMany({
      orderBy: { nom: "asc" },
      select: { id: true, nom: true, color: true, type: true, matriculeLabel: true, grades: { orderBy: { ordre: "asc" }, select: { id: true, nom: true } } },
    }),
    prisma.character.findMany({
      orderBy: { nom: "asc" },
      select: { id: true, nom: true, player: { select: { pseudo: true } } },
    }),
    prisma.groupeSection
      .findMany({
        orderBy: { ordre: "asc" },
        select: { id: true, nom: true, color: true, groupeId: true, grades: { orderBy: { ordre: "asc" }, select: { id: true, nom: true } } },
      })
      // Sans la migration des grades de section : on garde au moins les sections.
      .catch(() =>
        prisma.groupeSection
          .findMany({ orderBy: { ordre: "asc" }, select: { id: true, nom: true, color: true, groupeId: true } })
          .then((rows) => rows.map((r) => ({ ...r, grades: [] as { id: string; nom: string }[] })))
          .catch(() => [] as { id: string; nom: string; color: string | null; groupeId: string; grades: { id: string; nom: string }[] }[]),
      ),
    isNew
      ? []
      : prisma.characterGroupeSection
          .findMany({ where: { characterGroupe: { characterId: id } }, select: { characterGroupeId: true, sectionId: true, gradeId: true } })
          .catch(() =>
            prisma.characterGroupeSection
              .findMany({ where: { characterGroupe: { characterId: id } }, select: { characterGroupeId: true, sectionId: true } })
              .then((rows) => rows.map((r) => ({ ...r, gradeId: null as string | null })))
              .catch(() => [] as { characterGroupeId: string; sectionId: string; gradeId: string | null }[]),
          ),
    isNew
      ? []
      : prisma.characterGroupeActuel.findMany({ where: { characterGroupe: { characterId: id } } }).catch(() => []),
  ]);

  if (!isNew && !c) notFound();

  const [soundFeats, duplicates, featured] = c
    ? await Promise.all([
        loadSoundFeats(c.sounds.map((s) => s.id), { includeHidden: true }),
        loadDuplicateOwners(c.sounds.map((s) => s.url), c.id),
        loadFeaturedSounds([c.id], { includeHidden: true }),
      ])
    : [new Map() as Awaited<ReturnType<typeof loadSoundFeats>>, new Map() as Awaited<ReturnType<typeof loadDuplicateOwners>>, []];

  const initial: EditorCharacter = c
    ? {
        id: c.id,
        nom: c.nom,
        role: c.role,
        etatVie: c.etatVie,
        description: c.description ?? "",
        lienReddifs: parseRediffusions(c.lienReddifs),
        imageUrl: c.imageUrl,
        playerId: c.playerId,
        versionIds: c.versions.map((v) => v.id),
        locationX: c.locationX,
        locationY: c.locationY,
        createdAt: c.createdAt.toISOString(),
        memberships: c.groupes.map((m) => ({
          key: m.id,
          groupeId: m.groupeId,
          versionId: m.versionId,
          gradeId: m.gradeId,
          matricule: m.matricule ?? "",
          note: m.note ?? "",
          actuel: actuels.some((x) => x.characterGroupeId === m.id),
          sectionIds: memberSections.filter((x) => x.characterGroupeId === m.id).map((x) => x.sectionId),
          sectionGrades: Object.fromEntries(
            memberSections.filter((x) => x.characterGroupeId === m.id && x.gradeId).map((x) => [x.sectionId, x.gradeId!]),
          ),
        })),
        sounds: c.sounds.map((s) => ({
          key: s.id,
          titre: s.titre,
          artiste: s.artiste ?? "",
          url: s.url,
          featIds: (soundFeats.get(s.id) ?? []).map((x) => x.id),
          duplicates: duplicates.get(soundKey(s.url).key) ?? [],
        })),
        featuredOn: featured.map(({ sound, main }) => ({ id: sound.id, titre: sound.titre, artiste: sound.artiste, main })),
        // Point de vue de ce perso (voir lib/character-page.ts).
        relations: [
          ...c.relationsA.map((r) => ({ key: r.id, otherId: r.personnageBId, type: r.typeRelation ?? "", inverse: r.typeRelationInverse ?? "" })),
          ...c.relationsB.map((r) => ({ key: r.id, otherId: r.personnageAId, type: r.typeRelationInverse ?? "", inverse: r.typeRelation ?? "" })),
        ],
      }
    : {
        id: null,
        nom: "",
        role: null,
        etatVie: "EN_VIE",
        description: "",
        lienReddifs: [],
        imageUrl: null,
        playerId: player && players.some((p) => p.id === player) ? player : null,
        versionIds: [],
        locationX: null,
        locationY: null,
        createdAt: null,
        memberships: [],
        sounds: [],
        featuredOn: [],
        relations: [],
      };

  const backHref = back && back.startsWith("/admin/") ? back : "/admin/characters";

  return (
    <CharacterEditor
      key={initial.id ?? "new"}
      initial={initial}
      backHref={backHref}
      players={players}
      versions={[...versions].sort((a, b) => versionRank(a.id) - versionRank(b.id))}
      groupes={groupes.map((g) => ({ ...g, sections: sectionRows.filter((x) => x.groupeId === g.id).map(({ id, nom, color, grades }) => ({ id, nom, color, grades })) }))}
      characters={characters.map((x) => ({ id: x.id, nom: x.nom, pseudo: x.player?.pseudo ?? null }))}
    />
  );
}
