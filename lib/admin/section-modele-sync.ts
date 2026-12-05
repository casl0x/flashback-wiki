import "server-only";

import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

export type SectionGradeState = { id: string; nom: string; color: string | null };
/** Section d'un modèle (avec ses grades), avant ou après modification. */
export type SectionItemState = { id: string; nom: string; color: string | null; grades: SectionGradeState[] };

const norm = (s: string) => s.trim().toLowerCase();

type Row = { id: string | null; nom: string; color: string | null; itemId: string | null; members: number };

/**
 * Réconcilie une liste d'éléments d'un groupe (sections, ou grades d'une section) avec les éléments d'un modèle.
 * Mêmes règles que pour les modèles de grades :
 * - ajouté au modèle : créé dans le groupe (ou relié à un élément du même nom déjà présent) ;
 * - renommé : suivi, sauf si le groupe l'avait renommé lui-même ou porte déjà ce nom ;
 * - couleur : suivie seulement si le groupe avait gardé celle du modèle ;
 * - retiré du modèle : supprimé s'il n'a aucun membre, sinon conservé comme élément propre ;
 * - ordre : celui du modèle ; un élément propre au groupe reste juste après celui qui le précédait.
 */
function reconcile<R extends Row>(
  input: R[],
  before: Map<string, { id: string; nom: string; color: string | null }>,
  after: { id: string; nom: string; color: string | null }[],
  make: (item: { id: string; nom: string; color: string | null }) => R,
  label: (r: R) => string,
): { rows: R[]; toDelete: string[]; notes: string[] } {
  const afterIds = new Set(after.map((i) => i.id));
  const rank = new Map(after.map((i, idx) => [i.id, idx]));
  const notes: string[] = [];
  const toDelete: string[] = [];

  let rows = input.map((r) => ({ ...r }));
  rows = rows.filter((r) => {
    if (!r.itemId || afterIds.has(r.itemId)) return true;
    if (before.has(r.itemId) && r.members === 0 && r.id) {
      toDelete.push(r.id);
      notes.push(`${label(r)} retiré`);
      return false;
    }
    if (before.has(r.itemId)) notes.push(`${label(r)} conservé (${r.members} membre${r.members > 1 ? "s" : ""})`);
    r.itemId = null;
    return true;
  });

  const nameTaken = (nom: string, self: R | null) => rows.some((r) => r !== self && norm(r.nom) === norm(nom));

  for (const item of after) {
    const old = before.get(item.id);
    const row = rows.find((r) => r.itemId === item.id);
    if (!row) {
      const same = rows.find((r) => !r.itemId && norm(r.nom) === norm(item.nom));
      if (same) {
        same.itemId = item.id;
      } else if (!old && nameTaken(item.nom, null)) {
        notes.push(`« ${item.nom} » non ajouté (nom déjà pris)`);
      } else if (!old) {
        rows.push(make(item));
        notes.push(`+ « ${item.nom} »`);
      }
      continue;
    }
    if (old && old.nom !== item.nom && norm(row.nom) === norm(old.nom) && row.nom !== item.nom) {
      if (norm(item.nom) !== norm(row.nom) && nameTaken(item.nom, row)) {
        notes.push(`« ${row.nom} » non renommé (« ${item.nom} » existe déjà)`);
      } else {
        notes.push(`« ${row.nom} » → « ${item.nom} »`);
        row.nom = item.nom;
      }
    }
    if (old && (row.color ?? null) === (old.color ?? null) && (row.color ?? null) !== (item.color ?? null)) {
      row.color = item.color;
    }
  }

  const head: R[] = [];
  const blocks: R[][] = [];
  for (const r of rows) {
    if (r.itemId) blocks.push([r]);
    else if (blocks.length) blocks[blocks.length - 1].push(r);
    else head.push(r);
  }
  blocks.sort((a, b) => rank.get(a[0].itemId!)! - rank.get(b[0].itemId!)!);
  return { rows: [...head, ...blocks.flat()], toDelete, notes };
}

type GradeRow = Row;
type SectionRow = Row & { grades: GradeRow[] };

/**
 * Répercute la modification d'un modèle de sections (sections et grades de section) sur les services publics
 * liés et non dissous. Retourne une ligne de récap par groupe modifié.
 */
export async function syncGroupesWithSectionModele(
  tx: Tx,
  modeleId: string,
  before: SectionItemState[],
  after: SectionItemState[], // dans l'ordre du modèle
): Promise<string[]> {
  const groupes = await tx.groupe.findMany({
    where: { sectionModeleId: modeleId, dissous: false },
    orderBy: { nom: "asc" },
    select: {
      id: true,
      nom: true,
      sections: {
        orderBy: { ordre: "asc" },
        select: {
          id: true,
          nom: true,
          color: true,
          modeleItemId: true,
          _count: { select: { members: true } },
          grades: {
            orderBy: { ordre: "asc" },
            select: { id: true, nom: true, color: true, modeleGradeId: true, _count: { select: { members: true } } },
          },
        },
      },
    },
  });

  const beforeById = new Map(before.map((i) => [i.id, i]));
  const afterById = new Map(after.map((i) => [i.id, i]));
  const report: string[] = [];

  for (const g of groupes) {
    const input: SectionRow[] = g.sections.map((s) => ({
      id: s.id,
      nom: s.nom,
      color: s.color,
      itemId: s.modeleItemId,
      members: s._count.members,
      grades: s.grades.map((x) => ({
        id: x.id,
        nom: x.nom,
        color: x.color,
        itemId: x.modeleGradeId,
        members: x._count.members,
      })),
    }));

    const top = reconcile<SectionRow>(
      input,
      beforeById,
      after,
      (item) => ({
        id: null,
        nom: item.nom,
        color: item.color,
        itemId: item.id,
        members: 0,
        grades: (afterById.get(item.id)?.grades ?? []).map((x) => ({
          id: null,
          nom: x.nom,
          color: x.color,
          itemId: x.id,
          members: 0,
        })),
      }),
      (r) => `section « ${r.nom} »`,
    );
    const notes = [...top.notes];
    const gradeDeletes: string[] = [];

    // Grades de chaque section liée à une section du modèle.
    for (const s of top.rows) {
      if (!s.itemId || !afterById.has(s.itemId)) continue;
      if (!s.id) continue; // section créée à l'instant : ses grades viennent déjà du modèle
      const item = afterById.get(s.itemId)!;
      const prev = beforeById.get(s.itemId);
      const r = reconcile<GradeRow>(
        s.grades,
        new Map((prev?.grades ?? []).map((x) => [x.id, x])),
        item.grades,
        (x) => ({ id: null, nom: x.nom, color: x.color, itemId: x.id, members: 0 }),
        (x) => `grade « ${x.nom} » de ${s.nom}`,
      );
      s.grades = r.rows;
      gradeDeletes.push(...r.toDelete);
      notes.push(...r.notes);
    }

    const sig = (rows: SectionRow[]) =>
      rows.map((s) => `${s.id}|${s.nom}|${s.color}|${s.itemId}|${s.grades.map((x) => `${x.id}|${x.nom}|${x.color}|${x.itemId}`).join(",")}`).join(";");
    if (sig(input) === sig(top.rows) && top.toDelete.length === 0 && gradeDeletes.length === 0) continue;

    if (top.toDelete.length) await tx.groupeSection.deleteMany({ where: { id: { in: top.toDelete } } });
    if (gradeDeletes.length) await tx.groupeSectionGrade.deleteMany({ where: { id: { in: gradeDeletes } } });

    // Renommage en deux temps pour éviter les collisions de nom uniques.
    for (const s of top.rows.filter((x) => x.id)) {
      await tx.groupeSection.update({ where: { id: s.id! }, data: { nom: `__tmp_${s.id}` } });
    }
    for (const [i, s] of top.rows.entries()) {
      const data = { nom: s.nom.trim(), color: s.color, ordre: i, modeleItemId: s.itemId };
      const saved = s.id
        ? await tx.groupeSection.update({ where: { id: s.id }, data })
        : await tx.groupeSection.create({ data: { ...data, groupeId: g.id } });

      for (const x of s.grades.filter((y) => y.id)) {
        await tx.groupeSectionGrade.update({ where: { id: x.id! }, data: { nom: `__tmp_${x.id}` } });
      }
      for (const [j, x] of s.grades.entries()) {
        const gd = { nom: x.nom.trim(), color: x.color, ordre: j, modeleGradeId: x.itemId };
        if (x.id) await tx.groupeSectionGrade.update({ where: { id: x.id }, data: gd });
        else await tx.groupeSectionGrade.create({ data: { ...gd, sectionId: saved.id } });
      }
    }
    report.push(`${g.nom} : ${notes.length ? notes.join(", ") : "ordre mis à jour"}`);
  }

  return report;
}
