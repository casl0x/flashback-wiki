"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type SectionModeleInput = {
  id: string | null;
  nom: string;
  sections: { nom: string; color: string | null; grades: { nom: string; color: string | null }[] }[];
};

/** Remplace la liste des modèles de sections (ordre de la liste = ordre d'affichage). */
export async function saveSectionModeles(list: SectionModeleInput[]): Promise<ActionResult> {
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

    await prisma.$transaction(
      async (tx) => {
        const keep = list.filter((m) => m.id).map((m) => m.id!);
        await tx.sectionModele.deleteMany({ where: { id: { notIn: keep } } });
        for (const m of list.filter((x) => x.id)) {
          await tx.sectionModele.update({ where: { id: m.id! }, data: { nom: `__tmp_${m.id}` } });
        }
        for (const [i, m] of list.entries()) {
          const data = { nom: m.nom.trim(), ordre: i };
          const row = m.id
            ? await tx.sectionModele.update({ where: { id: m.id }, data })
            : await tx.sectionModele.create({ data });
          await tx.sectionModeleItem.deleteMany({ where: { modeleId: row.id } });
          if (m.sections.length) {
            for (const [j, g] of m.sections.entries()) {
              await tx.sectionModeleItem.create({
                data: {
                  modeleId: row.id,
                  nom: g.nom.trim(),
                  color: clean(g.color),
                  ordre: j,
                  grades: {
                    create: g.grades.map((x, k) => ({ nom: x.nom.trim(), color: clean(x.color), ordre: k })),
                  },
                },
              });
            }
          }
        }
      },
      { timeout: 20000 },
    );

    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
