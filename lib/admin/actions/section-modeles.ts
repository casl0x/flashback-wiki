"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { recordModeles, snapModeles } from "@/lib/admin/journal";
import { prisma } from "@/lib/db";
import { syncGroupesWithSectionModele, type SectionItemState } from "@/lib/admin/section-modele-sync";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

type GradeIn = { id: string | null; nom: string; color: string | null };
export type SectionModeleInput = {
  id: string | null;
  nom: string;
  // `id` garde le lien avec les sections (et grades) des services (renommage, suppression).
  sections: { id: string | null; nom: string; color: string | null; grades: GradeIn[] }[];
};

/**
 * Remplace la liste des modèles de sections (ordre de la liste = ordre d'affichage) et répercute les changements
 * sur les services publics liés. Retourne le récap des groupes modifiés.
 */
export async function saveSectionModeles(list: SectionModeleInput[]): Promise<ActionResult<{ synced: string[] }>> {
  try {
    await requireAdmin("section-modeles");

    const names = list.map((m) => m.nom.trim().toLowerCase());
    if (names.some((n) => !n)) return { ok: false, error: "Chaque modèle doit avoir un nom." };
    if (new Set(names).size !== names.length) return { ok: false, error: "Deux modèles portent le même nom." };
    for (const m of list) {
      const sn = m.sections.map((g) => g.nom.trim().toLowerCase());
      if (sn.some((n) => !n)) return { ok: false, error: `Chaque section de « ${m.nom} » doit avoir un nom.` };
      if (new Set(sn).size !== sn.length) {
        return { ok: false, error: `Deux sections de « ${m.nom} » portent le même nom.` };
      }
      for (const sc of m.sections) {
        const gn = sc.grades.map((x) => x.nom.trim().toLowerCase());
        if (gn.some((n) => !n)) return { ok: false, error: `Chaque grade de « ${sc.nom} » doit avoir un nom.` };
        if (new Set(gn).size !== gn.length) return { ok: false, error: `Deux grades de « ${sc.nom} » portent le même nom.` };
      }
    }

    const before = await snapModeles("sections");
    const synced = await prisma.$transaction(
      async (tx) => {
        const report: string[] = [];
        const keep = list.filter((m) => m.id).map((m) => m.id!);
        await tx.sectionModele.deleteMany({ where: { id: { notIn: keep } } });
        // Renommage en deux temps pour éviter les collisions de nom uniques.
        for (const m of list.filter((x) => x.id)) {
          await tx.sectionModele.update({ where: { id: m.id! }, data: { nom: `__tmp_${m.id}` } });
        }
        for (const [i, m] of list.entries()) {
          const data = { nom: m.nom.trim(), ordre: i };
          const row = m.id
            ? await tx.sectionModele.update({ where: { id: m.id }, data })
            : await tx.sectionModele.create({ data });

          // Sections et grades mis à jour sur place (et non recréés) pour que les services suivent les renommages.
          const beforeRows = await tx.sectionModeleItem.findMany({
            where: { modeleId: row.id },
            orderBy: { ordre: "asc" },
            include: { grades: { orderBy: { ordre: "asc" } } },
          });
          const before: SectionItemState[] = beforeRows.map((s) => ({
            id: s.id,
            nom: s.nom,
            color: s.color,
            grades: s.grades.map((x) => ({ id: x.id, nom: x.nom, color: x.color })),
          }));
          const knownItems = new Set(before.map((s) => s.id));
          const after: SectionItemState[] = [];
          const gradeDeletes: string[] = [];

          for (const [j, sc] of m.sections.entries()) {
            const sd = { nom: sc.nom.trim(), color: clean(sc.color), ordre: j };
            const item =
              sc.id && knownItems.has(sc.id)
                ? await tx.sectionModeleItem.update({ where: { id: sc.id }, data: sd })
                : await tx.sectionModeleItem.create({ data: { ...sd, modeleId: row.id } });
            const knownGrades = new Set((beforeRows.find((b) => b.id === item.id)?.grades ?? []).map((x) => x.id));
            const gradesAfter: SectionItemState["grades"] = [];
            for (const [k, gr] of sc.grades.entries()) {
              const gd = { nom: gr.nom.trim(), color: clean(gr.color), ordre: k };
              const saved =
                gr.id && knownGrades.has(gr.id)
                  ? await tx.sectionModeleGrade.update({ where: { id: gr.id }, data: gd })
                  : await tx.sectionModeleGrade.create({ data: { ...gd, itemId: item.id } });
              gradesAfter.push({ id: saved.id, nom: saved.nom, color: saved.color });
            }
            for (const id of knownGrades) if (!gradesAfter.some((x) => x.id === id)) gradeDeletes.push(id);
            after.push({ id: item.id, nom: item.nom, color: item.color, grades: gradesAfter });
          }

          // Les services sont synchronisés avant la suppression des sections et grades retirés, pour savoir
          // lesquels en dépendaient.
          report.push(...(await syncGroupesWithSectionModele(tx, row.id, before, after)));
          await tx.sectionModeleItem.deleteMany({ where: { modeleId: row.id, id: { notIn: after.map((x) => x.id) } } });
          if (gradeDeletes.length) await tx.sectionModeleGrade.deleteMany({ where: { id: { in: gradeDeletes } } });
        }
        return report;
      },
      { timeout: 30000 },
    );

    await recordModeles(before, await snapModeles("sections"), "/admin/section-modeles");
    await refreshAll();
    return { ok: true, data: { synced } };
  } catch (e) {
    return failure(e);
  }
}
