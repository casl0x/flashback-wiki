import "server-only";

import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/** Grade d'un modèle, avant ou après modification. */
export type ModeleItemState = { id: string; nom: string; color: string | null };

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Répercute la modification d'un modèle de grades sur les groupes liés et non dissous.
 *
 * - Grade ajouté au modèle : créé dans le groupe (ou relié à un grade du même nom déjà présent).
 * - Grade renommé : renommé dans le groupe, sauf si le groupe l'avait renommé lui-même
 *   ou porte déjà un grade de ce nom.
 * - Couleur changée : suivie seulement si le groupe avait gardé celle du modèle.
 * - Grade retiré du modèle : supprimé du groupe s'il n'a aucun membre, sinon conservé comme grade propre.
 * - Ordre : les grades du modèle suivent son ordre ; un grade propre au groupe reste juste après
 *   le grade qui le précédait.
 *
 * Retourne une ligne de récap par groupe modifié.
 */
export async function syncGroupesWithModele(
  tx: Tx,
  modeleId: string,
  before: ModeleItemState[],
  after: ModeleItemState[], // dans l'ordre du modèle
): Promise<string[]> {
  const groupes = await tx.groupe.findMany({
    where: { gradeModeleId: modeleId, dissous: false },
    select: {
      id: true,
      nom: true,
      grades: {
        orderBy: { ordre: "asc" },
        select: { id: true, nom: true, color: true, modeleItemId: true, _count: { select: { members: true } } },
      },
    },
    orderBy: { nom: "asc" },
  });

  const beforeById = new Map(before.map((i) => [i.id, i]));
  const afterIds = new Set(after.map((i) => i.id));
  const rank = new Map(after.map((i, idx) => [i.id, idx]));
  const report: string[] = [];

  for (const g of groupes) {
    const notes: string[] = [];
    type Row = { id: string | null; nom: string; color: string | null; itemId: string | null; members: number };
    let rows: Row[] = g.grades.map((x) => ({
      id: x.id,
      nom: x.nom,
      color: x.color,
      itemId: x.modeleItemId,
      members: x._count.members,
    }));
    const toDelete: string[] = [];

    // Grades retirés du modèle (ou liés à un autre modèle) : supprimés s'ils sont vides, sinon détachés.
    rows = rows.filter((r) => {
      if (!r.itemId || afterIds.has(r.itemId)) return true;
      if (beforeById.has(r.itemId) && r.members === 0 && r.id) {
        toDelete.push(r.id);
        notes.push(`« ${r.nom} » retiré`);
        return false;
      }
      if (beforeById.has(r.itemId)) notes.push(`« ${r.nom} » conservé (${r.members} membre${r.members > 1 ? "s" : ""})`);
      r.itemId = null;
      return true;
    });

    const nameTaken = (nom: string, self: Row | null) =>
      rows.some((r) => r !== self && norm(r.nom) === norm(nom));

    for (const item of after) {
      const old = beforeById.get(item.id);
      const row = rows.find((r) => r.itemId === item.id);

      if (!row) {
        // Grade pas encore relié : on rattache un grade du même nom, sinon on ne crée que les nouveaux
        // grades du modèle (un grade existant retiré à la main du groupe ne revient pas tout seul).
        const same = rows.find((r) => !r.itemId && norm(r.nom) === norm(item.nom));
        if (same) {
          same.itemId = item.id;
        } else if (!old && nameTaken(item.nom, null)) {
          notes.push(`« ${item.nom} » non ajouté (nom déjà pris)`);
        } else if (!old) {
          rows.push({ id: null, nom: item.nom, color: item.color, itemId: item.id, members: 0 });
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

    // Ordre : chaque grade du modèle emmène derrière lui les grades propres qui le suivaient.
    const head: Row[] = [];
    const blocks: Row[][] = [];
    for (const r of rows) {
      if (r.itemId) blocks.push([r]);
      else if (blocks.length) blocks[blocks.length - 1].push(r);
      else head.push(r);
    }
    blocks.sort((a, b) => rank.get(a[0].itemId!)! - rank.get(b[0].itemId!)!);
    const ordered = [...head, ...blocks.flat()];

    const original = g.grades.map((x) => `${x.id}|${x.nom}|${x.color}|${x.modeleItemId}`).join(",");
    const next = ordered.map((r) => `${r.id}|${r.nom}|${r.color}|${r.itemId}`).join(",");
    if (original === next && toDelete.length === 0) continue;

    if (toDelete.length) await tx.groupeGrade.deleteMany({ where: { id: { in: toDelete } } });
    // Renommage en deux temps pour éviter les collisions de nom uniques.
    for (const r of ordered.filter((x) => x.id)) {
      await tx.groupeGrade.update({ where: { id: r.id! }, data: { nom: `__tmp_${r.id}` } });
    }
    for (const [i, r] of ordered.entries()) {
      const data = { nom: r.nom.trim(), color: r.color, ordre: i, modeleItemId: r.itemId };
      if (r.id) await tx.groupeGrade.update({ where: { id: r.id }, data });
      else await tx.groupeGrade.create({ data: { ...data, groupeId: g.id } });
    }
    report.push(`${g.nom} : ${notes.length ? notes.join(", ") : "ordre mis à jour"}`);
  }

  return report;
}

/**
 * Relie les grades d'un groupe aux grades de son modèle : un lien existant vers ce modèle est gardé,
 * sinon le grade est rapproché par nom. Retourne l'id du grade du modèle pour chaque grade (ou null).
 */
export function matchGradesToModele(
  grades: { nom: string; currentItemId: string | null }[],
  items: { id: string; nom: string }[],
): (string | null)[] {
  const itemIds = new Set(items.map((i) => i.id));
  const used = new Set<string>();
  const result: (string | null)[] = grades.map((g) => {
    if (g.currentItemId && itemIds.has(g.currentItemId) && !used.has(g.currentItemId)) {
      used.add(g.currentItemId);
      return g.currentItemId;
    }
    return null;
  });
  grades.forEach((g, i) => {
    if (result[i]) return;
    const item = items.find((x) => !used.has(x.id) && norm(x.nom) === norm(g.nom));
    if (item) {
      used.add(item.id);
      result[i] = item.id;
    }
  });
  return result;
}
