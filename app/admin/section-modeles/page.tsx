import StructureTabs from "@/app/_composents/admin/StructureTabs";
import { Notice } from "@/app/_composents/admin/ui";
import { prisma } from "@/lib/db";
import SectionModelesManager from "./SectionModelesManager";

export const dynamic = "force-dynamic";

export default async function AdminSectionModeles() {
  const modeles = await prisma.sectionModele
    .findMany({
      orderBy: [{ ordre: "asc" }, { nom: "asc" }],
      include: {
        sections: { orderBy: { ordre: "asc" }, include: { grades: { orderBy: { ordre: "asc" } } } },
        groupes: { orderBy: { nom: "asc" }, select: { nom: true, dissous: true } },
      },
    })
    .catch(() => null);

  return (
    <>
      <StructureTabs active="/admin/section-modeles" meta="Listes de sections réutilisables (ex. Police : DOA, Crime…), reprises automatiquement par les services publics liés." />
      {modeles === null ? (
        <Notice tone="error">
          Les tables des sections n’existent pas encore dans la base : exécute
          d’abord le SQL de la migration « groupe_sections ».
        </Notice>
      ) : (
        <SectionModelesManager
          initial={modeles.map((m) => ({
            key: m.id,
            id: m.id,
            nom: m.nom,
            groupes: m.groupes.filter((g) => !g.dissous).map((g) => g.nom),
            sections: m.sections.map((g) => ({
              key: g.id,
              id: g.id,
              nom: g.nom,
              color: g.color ?? "",
              grades: g.grades.map((x) => ({ key: x.id, id: x.id, nom: x.nom, color: x.color ?? "" })),
            })),
          }))}
        />
      )}
    </>
  );
}
