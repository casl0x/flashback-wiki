"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { recordChange } from "@/lib/admin/journal";
import type { JournalDetail } from "@/lib/admin/journal-kinds";
import { prisma } from "@/lib/db";
import { groupeHref } from "@/lib/groupe-types";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

// Membres d'un groupe, gérés depuis sa page d'admin : chaque geste est enregistré tout de suite.

export type MemberSection = { sectionId: string; gradeId: string | null };

const NOTE_MAX = 80; // même limite que sur la fiche du perso

const memberSelect = {
  id: true,
  versionId: true,
  gradeId: true,
  matricule: true,
  note: true,
  groupeId: true,
  grade: { select: { nom: true } },
  character: { select: { nom: true } },
  groupe: { select: { nom: true, slug: true, type: true } },
  sections: { select: { section: { select: { nom: true } }, grade: { select: { nom: true } } } },
} as const;

const loadMember = (id: string) => prisma.characterGroupe.findUnique({ where: { id }, select: memberSelect });
type Member = NonNullable<Awaited<ReturnType<typeof loadMember>>>;

const sectionsText = (m: Member) =>
  m.sections.map((s) => `${s.section.nom}${s.grade ? ` (${s.grade.nom})` : ""}`).join(", ") || null;

async function log(m: Member, action: string, details: JournalDetail[]) {
  await recordChange({
    section: "groupes",
    action,
    label: m.groupe.nom,
    href: groupeHref(m.groupe),
    details: [...(m.versionId ? [{ champ: "Version", avant: null, apres: m.versionId }] : []), ...details],
  });
}

async function gradeOf(groupeId: string, gradeId: string | null) {
  if (!gradeId) return null;
  const g = await prisma.groupeGrade.findFirst({ where: { id: gradeId, groupeId }, select: { id: true } });
  if (!g) throw new Error("Ce grade n'existe plus dans ce groupe. Recharge la page.");
  return g.id;
}

/** Ajoute un perso au groupe pour une version : ce passage devient le dernier de son parcours. */
export async function addGroupeMember(
  groupeId: string,
  input: { characterId: string; versionId: string; gradeId: string | null },
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAdmin("groupes");
    const { characterId, versionId } = input;
    if (!versionId) return { ok: false, error: "Choisis une version." };
    const gradeId = await gradeOf(groupeId, input.gradeId);
    const last = await prisma.characterGroupe.findFirst({
      where: { characterId },
      orderBy: { ordre: "desc" },
      select: { ordre: true, groupeId: true, versionId: true },
    });
    if (last?.groupeId === groupeId && last.versionId === versionId) {
      return { ok: false, error: "Ce perso est déjà dans le groupe pour cette version." };
    }
    const m = await prisma.characterGroupe.create({
      data: { characterId, groupeId, versionId, gradeId, ordre: (last?.ordre ?? -1) + 1 },
      select: memberSelect,
    });
    await log(m, `a ajouté ${m.character.nom} à`, m.grade ? [{ champ: "Grade", avant: null, apres: m.grade.nom }] : []);
    await refreshAll();
    return { ok: true, data: { id: m.id } };
  } catch (e) {
    return failure(e);
  }
}

/** Change le grade, le matricule, la précision ou les sections d'un membre (seuls les champs fournis). */
export async function updateGroupeMember(
  id: string,
  patch: { gradeId?: string | null; matricule?: string; note?: string; sections?: MemberSection[] },
): Promise<ActionResult> {
  try {
    await requireAdmin("groupes");
    const before = await loadMember(id);
    if (!before) return { ok: false, error: "Ce membre n'est plus dans le groupe. Recharge la page." };
    const gradeId = patch.gradeId === undefined ? undefined : await gradeOf(before.groupeId, patch.gradeId);

    let sections: MemberSection[] | undefined;
    if (patch.sections) {
      const known = await prisma.groupeSection.findMany({
        where: { groupeId: before.groupeId },
        select: { id: true, grades: { select: { id: true } } },
      });
      const wanted = new Map(patch.sections.map((s) => [s.sectionId, s.gradeId]));
      sections = known
        .filter((s) => wanted.has(s.id))
        .map((s) => ({ sectionId: s.id, gradeId: s.grades.find((g) => g.id === wanted.get(s.id))?.id ?? null }));
    }

    await prisma.$transaction(async (tx) => {
      await tx.characterGroupe.update({
        where: { id },
        data: {
          gradeId,
          matricule: patch.matricule === undefined ? undefined : clean(patch.matricule),
          note: patch.note === undefined ? undefined : (clean(patch.note)?.slice(0, NOTE_MAX) ?? null),
        },
      });
      if (sections) {
        await tx.characterGroupeSection.deleteMany({ where: { characterGroupeId: id } });
        if (sections.length) {
          await tx.characterGroupeSection.createMany({ data: sections.map((s) => ({ ...s, characterGroupeId: id })) });
        }
      }
    });

    const after = (await loadMember(id)) ?? before;
    const changes = (
      [
        { champ: "Grade", phrase: "le grade", avant: before.grade?.nom ?? null, apres: after.grade?.nom ?? null },
        { champ: "Matricule", phrase: "le matricule", avant: before.matricule, apres: after.matricule },
        { champ: "Précision", phrase: "la précision", avant: before.note, apres: after.note },
        { champ: "Sections", phrase: "les sections", avant: sectionsText(before), apres: sectionsText(after) },
      ] as const
    ).filter((c) => c.avant !== c.apres);
    if (changes.length) {
      const what = changes.length === 1 ? changes[0].phrase : "la place";
      await log(
        after,
        `a changé ${what} de ${after.character.nom} dans`,
        changes.map(({ champ, avant, apres }) => ({ champ, avant, apres })),
      );
      await refreshAll();
    }
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Retire ce passage du groupe. La fiche du perso et ses autres passages ne bougent pas. */
export async function removeGroupeMember(id: string): Promise<ActionResult> {
  try {
    await requireAdmin("groupes");
    const m = await loadMember(id);
    if (!m) return { ok: true };
    await prisma.characterGroupe.delete({ where: { id } });
    await log(m, `a retiré ${m.character.nom} de`, [
      { champ: "Grade", avant: m.grade?.nom ?? "Sans grade", apres: null },
      ...(sectionsText(m) ? [{ champ: "Sections", avant: sectionsText(m), apres: null }] : []),
    ]);
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
