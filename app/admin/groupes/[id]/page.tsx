import { versionRank } from "@/lib/version-rank";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import GroupeEditor from "./GroupeEditor";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ back?: string }>;
};

export default async function EditGroupePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { back } = await searchParams;
  const isNew = id === "new";
  const [g, others, versions, categories, modeles, fiches, sections, sectionModeles, characters, photo] = await Promise.all([
    isNew
      ? null
      : prisma.groupe.findUnique({
          where: { id },
          include: {
            grades: { orderBy: { ordre: "asc" }, include: { _count: { select: { members: true } } } },
            members: { select: { characterId: true, versionId: true } },
          },
        }),
    prisma.groupe.findMany({ where: isNew ? {} : { NOT: { id } }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    prisma.version.findMany({ select: { id: true, color: true } }),
    prisma.groupeCategorie.findMany({ orderBy: [{ ordre: "asc" }, { nom: "asc" }], select: { id: true, nom: true, type: true } }),
    // Tables absentes tant que la migration n'est pas appliquée : on n'affiche simplement pas le menu.
    prisma.gradeModele
      .findMany({
        orderBy: [{ ordre: "asc" }, { nom: "asc" }],
        select: {
          id: true,
          nom: true,
          type: true,
          grades: { orderBy: { ordre: "asc" }, select: { nom: true, color: true } },
        },
      })
      .catch(() => []),
    // Fiches par version : null tant que la migration n'est pas appliquée (ancien mode, un seul état « dissous »).
    isNew
      ? prisma.groupeVersion.count().then(() => [] as { versionId: string; description: string | null; dissous: boolean; raisonDissolution: string | null }[]).catch(() => null)
      : prisma.groupeVersion
          .findMany({
            where: { groupeId: id },
            select: { versionId: true, description: true, dissous: true, raisonDissolution: true },
          })
          .catch(() => null),
    // Sections : null tant que la migration n'est pas appliquée (le panneau n'apparaît pas).
    isNew
      ? prisma.groupeSection.count().then(() => [] as { id: string; nom: string; color: string | null; _count: { members: number }; grades: { id: string; nom: string; color: string | null }[] }[]).catch(() => null)
      : prisma.groupeSection
          .findMany({ where: { groupeId: id }, orderBy: { ordre: "asc" }, select: { id: true, nom: true, color: true, _count: { select: { members: true } }, grades: { orderBy: { ordre: "asc" }, select: { id: true, nom: true, color: true } } } })
          .catch(() => null),
    prisma.sectionModele
      .findMany({
        orderBy: [{ ordre: "asc" }, { nom: "asc" }],
        select: { id: true, nom: true, sections: { orderBy: { ordre: "asc" }, select: { nom: true, color: true, grades: { orderBy: { ordre: "asc" }, select: { nom: true, color: true } } } } },
      })
      .catch(() => []),
    prisma.character.findMany({ orderBy: { nom: "asc" }, select: { id: true, nom: true, player: { select: { pseudo: true } } } }),
    // Photo d'équipe : undefined tant que la migration n'est pas appliquée (le champ n'apparaît pas).
    prisma.groupePhoto.findUnique({ where: { groupeId: id } }).then((p) => p?.imageUrl ?? null).catch(() => undefined),
  ]);
  if (!isNew && !g) notFound();

  const color = new Map(versions.map((v) => [v.id, v.color]));
  const perVersion = new Map<string, Set<string>>();
  for (const m of g?.members ?? []) {
    if (!m.versionId) continue;
    if (!perVersion.has(m.versionId)) perVersion.set(m.versionId, new Set());
    perVersion.get(m.versionId)!.add(m.characterId);
  }
  const presence = [...perVersion.entries()]
    .sort(([a], [b]) => versionRank(b) - versionRank(a))
    .map(([v, s]) => ({ id: v, color: color.get(v) ?? "#C4C7CF", count: s.size }));

  const backHref = back && back.startsWith("/admin/") ? back : "/admin/groupes";

  return (
    <GroupeEditor
      key={g?.id ?? "new"}
      backHref={backHref}
      initial={{
        id: g?.id ?? null,
        nom: g?.nom ?? "",
        slug: g?.slug ?? "",
        color: g?.color ?? "#2F6FEB",
        description: g?.description ?? "",
        imageUrl: g?.imageUrl ?? null,
        photoUrl: photo,
        type: g?.type ?? "GROUPE",
        statut: g?.statut ?? "",
        juridiction: g?.juridiction ?? "",
        dissous: g?.dissous ?? false,
        fiches: fiches
          ? Object.fromEntries(
              fiches.map((f) => [
                f.versionId,
                {
                  description: f.description ?? "",
                  dissous: f.dissous,
                  raison: f.raisonDissolution ?? "",
                },
              ]),
            )
          : null,
        matriculeLabel: g ? (g.matriculeLabel ?? "") : "matricule",
        categorieId: g?.categorieId ?? null,
        gradeModeleId: g?.gradeModeleId ?? null,
        sectionModeleId: g?.sectionModeleId ?? null,
        grades: (g?.grades ?? []).map((gr) => ({ key: gr.id, id: gr.id, nom: gr.nom, color: gr.color ?? "", note: gr.note ?? "", members: gr._count.members })),
        sections: sections ? sections.map((x) => ({ key: x.id, id: x.id, nom: x.nom, color: x.color ?? "", members: x._count.members, grades: x.grades.map((y) => ({ key: y.id, id: y.id, nom: y.nom, color: y.color ?? "" })) })) : null,
      }}
      members={g ? new Set(g.members.map((m) => m.characterId)).size : 0}
      presence={presence}
      others={others}
      categories={categories}
      modeles={modeles}
      sectionModeles={sectionModeles}
      characters={characters}
      versionOptions={[...versions]
        .sort((a, b) => versionRank(b.id) - versionRank(a.id))
        .map((v) => ({ id: v.id, color: v.color }))}
    />
  );
}
