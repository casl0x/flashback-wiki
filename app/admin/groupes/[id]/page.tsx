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
  const [g, others, versions, categories, modeles, fiches] = await Promise.all([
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
        grades: (g?.grades ?? []).map((gr) => ({ key: gr.id, id: gr.id, nom: gr.nom, color: gr.color ?? "", members: gr._count.members })),
      }}
      members={g ? new Set(g.members.map((m) => m.characterId)).size : 0}
      presence={presence}
      others={others}
      categories={categories}
      modeles={modeles}
      versionOptions={[...versions]
        .sort((a, b) => versionRank(b.id) - versionRank(a.id))
        .map((v) => ({ id: v.id, color: v.color }))}
    />
  );
}
