"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { recordChange } from "@/lib/admin/journal";
import { prisma } from "@/lib/db";
import { LIEN_META, isLienType } from "@/lib/groupe-lien-kinds";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type LienInput = { groupeAId: string; groupeBId: string; versionId: string; type: string; note: string };

const NOTE_MAX = 200;
const HREF = "/personnages?vue=groupes";

const typeLabel = (t: string) => (isLienType(t) ? LIEN_META[t].label : t);

export async function saveLien(id: string | null, input: LienInput): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAdmin("relations");
    const { type, versionId } = input;
    if (!input.groupeAId || !input.groupeBId) return { ok: false, error: "Choisis les deux groupes." };
    if (input.groupeAId === input.groupeBId) return { ok: false, error: "Choisis deux groupes différents." };
    if (!versionId) return { ok: false, error: "Choisis une version." };
    if (!isLienType(type)) return { ok: false, error: "Type de lien inconnu." };
    // Une paire de groupes n'a qu'un lien par version, quel que soit l'ordre choisi.
    const [groupeAId, groupeBId] = [input.groupeAId, input.groupeBId].sort();
    const clash = await prisma.groupeLien.findUnique({
      where: { groupeAId_groupeBId_versionId: { groupeAId, groupeBId, versionId } },
      select: { id: true },
    });
    if (clash && clash.id !== id) return { ok: false, error: "Ces deux groupes ont déjà un lien dans cette version : modifie-le." };

    const before = id ? await prisma.groupeLien.findUnique({ where: { id } }) : null;
    const data = { groupeAId, groupeBId, versionId, type, note: clean(input.note)?.slice(0, NOTE_MAX) ?? null };
    const include = { groupeA: { select: { nom: true } }, groupeB: { select: { nom: true } } };
    const l = id
      ? await prisma.groupeLien.update({ where: { id }, data, include })
      : await prisma.groupeLien.create({ data, include });

    const details = [
      { champ: "Type", avant: before && typeLabel(before.type), apres: typeLabel(l.type) },
      { champ: "Pourquoi", avant: before?.note ?? null, apres: l.note },
      { champ: "Version", avant: before?.versionId ?? null, apres: l.versionId },
    ].filter((d) => d.avant !== d.apres);
    const moved = before && (before.groupeAId !== groupeAId || before.groupeBId !== groupeBId);
    if (!before || moved || details.length) {
      await recordChange({
        section: "liens",
        action: before ? "a changé le lien entre" : "a ajouté le lien entre",
        label: `${l.groupeA.nom} et ${l.groupeB.nom}`,
        href: HREF,
        details,
      });
    }
    await refreshAll();
    return { ok: true, data: { id: l.id } };
  } catch (e) {
    return failure(e);
  }
}

export async function deleteLien(id: string): Promise<ActionResult> {
  try {
    await requireAdmin("relations");
    const l = await prisma.groupeLien.delete({
      where: { id },
      include: { groupeA: { select: { nom: true } }, groupeB: { select: { nom: true } } },
    });
    await recordChange({
      section: "liens",
      action: "a supprimé le lien entre",
      label: `${l.groupeA.nom} et ${l.groupeB.nom}`,
      href: HREF,
      details: [
        { champ: "Type", avant: typeLabel(l.type), apres: null },
        { champ: "Version", avant: l.versionId, apres: null },
        ...(l.note ? [{ champ: "Pourquoi", avant: l.note, apres: null }] : []),
      ],
    });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
