import StructureTabs from "@/app/_composents/admin/StructureTabs";
import { Notice } from "@/app/_composents/admin/ui";
import { prisma } from "@/lib/db";
import GradeModelesManager from "./GradeModelesManager";

export const dynamic = "force-dynamic";

export default async function AdminGradeModeles() {
  // Si les tables n'existent pas encore (migration non appliquée), on le dit au lieu de planter.
  const modeles = await prisma.gradeModele
    .findMany({
      orderBy: [{ ordre: "asc" }, { nom: "asc" }],
      include: {
        grades: { orderBy: { ordre: "asc" } },
        groupes: { orderBy: { nom: "asc" }, select: { nom: true, dissous: true } },
      },
    })
    .catch(() => null);

  return (
    <>
      <StructureTabs active="/admin/grade-modeles" meta="Listes de grades réutilisables. Une modification est reprise automatiquement par les organisations liées." />
      {modeles === null ? (
        <Notice tone="error">
          Les tables des modèles de grades n’existent pas encore dans la base :
          exécute d’abord le SQL de la migration « grade_modeles ».
        </Notice>
      ) : (
        <GradeModelesManager
          initial={modeles.map((m) => ({
            key: m.id,
            id: m.id,
            nom: m.nom,
            type: m.type ?? "",
            groupes: m.groupes.filter((g) => !g.dissous).map((g) => g.nom),
            grades: m.grades.map((g) => ({
              key: g.id,
              id: g.id,
              nom: g.nom,
              color: g.color ?? "",
            })),
          }))}
        />
      )}
    </>
  );
}
