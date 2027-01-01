"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { recordChange } from "@/lib/admin/journal";
import { prisma } from "@/lib/db";
import { LIEN_META, isLienType, lienMot } from "@/lib/groupe-lien-kinds";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type LienInput = { groupeAId: string; groupeBId: string; versionId: string; type: string; note: string };

const NOTE_MAX = 200;
const HREF = "/personnages?vue=groupes";

const NOMS = { groupeA: { select: { nom: true } }, groupeB: { select: { nom: true } } } as const;
type Named = { type: string; groupeA: { nom: string }; groupeB: { nom: string } };

/** « Alliés », ou la phrase entière quand le lien a un sens : « LSPD protège Vagos ». */
const typeLabel = (l: Named) =>
  !isLienType(l.type) ? l.type : LIEN_META[l.type].sens ? `${l.groupeA.nom} ${lienMot(l.type)} ${l.groupeB.nom}` : LIEN_META[l.type].label;

export async function saveLien(id: string | null, input: LienInput): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAdmin("relations");
    const { type, versionId } = input;
    if (!input.groupeAId || !input.groupeBId) return { ok: false, error: "Choisis les deux groupes." };
    if (input.groupeAId === input.groupeBId) return { ok: false, error: "Choisis deux groupes différents." };
    if (!versionId) return { ok: false, error: "Choisis une version." };
    if (!isLienType(type)) return { ok: false, error: "Type de lien inconnu." };
    // L'ordre choisi compte quand le lien a un sens ; sinon il est toujours rangé pareil.
    const pair = [input.groupeAId, input.groupeBId];
    const [groupeAId, groupeBId] = LIEN_META[type].sens ? pair : [...pair].sort();
    // Une paire de groupes n'a qu'un lien par version, quel que soit l'ordre.
    const clash = await prisma.groupeLien.findFirst({
      where: { versionId, groupeAId: { in: pair }, groupeBId: { in: pair }, ...(id ? { id: { not: id } } : {}) },
      select: { id: true },
    });
    if (clash) return { ok: false, error: "Ces deux groupes ont déjà un lien dans cette version : modifie-le." };

    const before = id ? await prisma.groupeLien.findUnique({ where: { id }, include: NOMS }) : null;
    const data = { groupeAId, groupeBId, versionId, type, note: clean(input.note)?.slice(0, NOTE_MAX) ?? null };
    const l = id
      ? await prisma.groupeLien.update({ where: { id }, data, include: NOMS })
      : await prisma.groupeLien.create({ data, include: NOMS });

    const details = [
      { champ: "Type", avant: before && typeLabel(before), apres: typeLabel(l) },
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
      include: NOMS,
    });
    await recordChange({
      section: "liens",
      action: "a supprimé le lien entre",
      label: `${l.groupeA.nom} et ${l.groupeB.nom}`,
      href: HREF,
      details: [
        { champ: "Type", avant: typeLabel(l), apres: null },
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
