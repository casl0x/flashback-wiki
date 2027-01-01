"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { recordModeles, snapModeles } from "@/lib/admin/journal";
import { prisma } from "@/lib/db";
import { GROUPE_TYPES, type GroupeType } from "@/lib/groupe-types";
import { syncGroupesWithModele } from "@/lib/admin/grade-modele-sync";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type GradeModeleInput = {
  id: string | null;
  nom: string;
  type: GroupeType | null; // null = proposé pour tous les types
  // Du plus haut au plus bas. `id` garde le lien avec les grades des groupes (renommage, suppression).
  grades: { id: string | null; nom: string; color: string | null }[];
};

/**
 * Remplace la liste des modèles de grades (ordre de la liste = ordre d'affichage) et répercute
 * les changements sur les groupes liés. Retourne le récap des groupes modifiés.
 */
export async function saveGradeModeles(list: GradeModeleInput[]): Promise<ActionResult<{ synced: string[] }>> {
  try {
    await requireAdmin("grade-modeles");

    const names = list.map((m) => m.nom.trim().toLowerCase());
    if (names.some((n) => !n)) return { ok: false, error: "Chaque modèle doit avoir un nom." };
    if (new Set(names).size !== names.length) return { ok: false, error: "Deux modèles portent le même nom." };
    for (const m of list) {
      if (m.type && !GROUPE_TYPES.includes(m.type)) return { ok: false, error: "Type inconnu." };
      const gradeNames = m.grades.map((g) => g.nom.trim().toLowerCase());
      if (gradeNames.some((n) => !n)) return { ok: false, error: `Chaque grade de « ${m.nom} » doit avoir un nom.` };
      if (new Set(gradeNames).size !== gradeNames.length) {
        return { ok: false, error: `Deux grades de « ${m.nom} » portent le même nom.` };
      }
    }

    const before = await snapModeles("grades");
    const synced = await prisma.$transaction(
      async (tx) => {
        const report: string[] = [];
        const keep = list.filter((m) => m.id).map((m) => m.id!);
        await tx.gradeModele.deleteMany({ where: { id: { notIn: keep } } });
        // Renommage en deux temps pour éviter les collisions de nom uniques.
        for (const m of list.filter((x) => x.id)) {
          await tx.gradeModele.update({ where: { id: m.id! }, data: { nom: `__tmp_${m.id}` } });
        }
        for (const [i, m] of list.entries()) {
          const data = { nom: m.nom.trim(), type: m.type, ordre: i };
          const row = m.id
            ? await tx.gradeModele.update({ where: { id: m.id }, data })
            : await tx.gradeModele.create({ data });

          // Grades mis à jour sur place (et non recréés) pour que les groupes suivent les renommages.
          const before = await tx.gradeModeleItem.findMany({
            where: { modeleId: row.id },
            select: { id: true, nom: true, color: true },
          });
          const known = new Set(before.map((x) => x.id));
          const after = [];
          for (const [j, g] of m.grades.entries()) {
            const gd = { nom: g.nom.trim(), color: clean(g.color), ordre: j };
            const item =
              g.id && known.has(g.id)
                ? await tx.gradeModeleItem.update({ where: { id: g.id }, data: gd })
                : await tx.gradeModeleItem.create({ data: { ...gd, modeleId: row.id } });
            after.push({ id: item.id, nom: item.nom, color: item.color });
          }

          // Les groupes sont synchronisés avant la suppression des grades retirés, pour savoir lesquels
          // en dépendaient.
          report.push(...(await syncGroupesWithModele(tx, row.id, before, after)));
          await tx.gradeModeleItem.deleteMany({
            where: { modeleId: row.id, id: { notIn: after.map((x) => x.id) } },
          });
        }
        return report;
      },
      { timeout: 30000 },
    );

    await recordModeles(before, await snapModeles("grades"), "/admin/grade-modeles");
    await refreshAll();
    return { ok: true, data: { synced } };
  } catch (e) {
    return failure(e);
  }
}
