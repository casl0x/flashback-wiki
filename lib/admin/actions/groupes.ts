"use server";

import { cleanupReplacedImage } from "@/lib/cloudinary-server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordChange, recordSave, snapGroupe } from "@/lib/admin/journal";
import { logChange } from "@/lib/changelog";
import { prisma } from "@/lib/db";
import { slugify } from "@/lib/admin/slug";
import { versionRank } from "@/lib/version-rank";
import {
  CATEGORIE_TYPES,
  GROUPE_JURIDICTIONS,
  GROUPE_STATUTS,
  GROUPE_TYPE_META,
  groupeHref,
  type GroupeJuridiction,
  type GroupeStatut,
  type GroupeType,
} from "@/lib/groupe-types";
import { matchGradesToModele } from "@/lib/admin/grade-modele-sync";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type GradeInput = { id: string | null; nom: string; color: string | null; note?: string | null };
export type SectionInput = GradeInput & { grades: GradeInput[] };

/** Fiche d'un groupe pour une version (description propre, dissous, raison). */
export type GroupeFicheInput = {
  versionId: string;
  description: string | null;
  dissous: boolean;
  raison: string | null;
};

export type GroupeInput = {
  nom: string;
  slug: string;
  color: string | null;
  description: string | null;
  imageUrl: string | null;
  photoUrl?: string | null; // photo d'équipe ; absent : table absente (on n'y touche pas)
  type: GroupeType;
  statut: GroupeStatut | null; // type GROUPE uniquement
  juridiction: GroupeJuridiction | null; // type ENTREPRISE uniquement
  dissous: boolean; // ignoré quand `fiches` est fourni : l'état vient alors des fiches
  fiches: GroupeFicheInput[] | null; // null : tables des fiches absentes (ancien mode, un seul état)
  matriculeLabel: string | null; // services publics ; vide = valeur seule
  categorieId: string | null; // ignoré pour le type GROUPE
  grades: GradeInput[]; // du plus haut au plus bas
  gradeModeleId: string | null; // modèle de grades lié : ses changements se répercutent sur les grades
  sectionModeleId: string | null; // modèle de sections lié (services publics) : ses changements se répercutent
  sections: SectionInput[] | null; // services publics ; null : tables absentes ou autre type (on n'y touche pas)
};


export async function saveGroupe(id: string | null, input: GroupeInput): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    await requireAdmin("groupes");
    const nom = input.nom.trim();
    const slug = slugify(input.slug || nom);
    if (!nom || !slug) return { ok: false, error: "Le nom et le slug sont requis." };
    const gradeNames = input.grades.map((g) => g.nom.trim().toLowerCase());
    if (gradeNames.some((n) => !n)) return { ok: false, error: "Chaque grade doit avoir un nom." };
    if (new Set(gradeNames).size !== gradeNames.length) return { ok: false, error: "Deux grades portent le même nom." };

    const sections = input.type === "SERVICE_PUBLIC" ? input.sections : null;
    if (sections) {
      const sn = sections.map((g) => g.nom.trim().toLowerCase());
      if (sn.some((n) => !n)) return { ok: false, error: "Chaque section doit avoir un nom." };
      if (new Set(sn).size !== sn.length) return { ok: false, error: "Deux sections portent le même nom." };
      for (const sc of sections) {
        const gn = sc.grades.map((x) => x.nom.trim().toLowerCase());
        if (gn.some((n) => !n)) return { ok: false, error: `Chaque grade de la section « ${sc.nom} » doit avoir un nom.` };
        if (new Set(gn).size !== gn.length) return { ok: false, error: `Deux grades de la section « ${sc.nom} » portent le même nom.` };
      }
    }

    const modeleItems = input.gradeModeleId
      ? await prisma.gradeModeleItem.findMany({ where: { modeleId: input.gradeModeleId }, select: { id: true, nom: true } })
      : [];
    if (input.gradeModeleId && !(await prisma.gradeModele.findUnique({ where: { id: input.gradeModeleId }, select: { id: true } }))) {
      return { ok: false, error: "Modèle de grades introuvable." };
    }

    // Modèle de sections lié : uniquement pour un service public dont les sections sont gérées ici.
    const sectionModeleId = sections && input.type === "SERVICE_PUBLIC" ? input.sectionModeleId : null;
    const sectionModeleItems = sectionModeleId
      ? await prisma.sectionModeleItem.findMany({
          where: { modeleId: sectionModeleId },
          select: { id: true, nom: true, grades: { select: { id: true, nom: true } } },
        })
      : [];
    if (sectionModeleId && !(await prisma.sectionModele.findUnique({ where: { id: sectionModeleId }, select: { id: true } }))) {
      return { ok: false, error: "Modèle de sections introuvable." };
    }

    if (input.statut && !GROUPE_STATUTS.includes(input.statut)) return { ok: false, error: "Statut inconnu." };
    if (input.juridiction && !GROUPE_JURIDICTIONS.includes(input.juridiction)) return { ok: false, error: "Juridiction inconnue." };
    if (input.categorieId && CATEGORIE_TYPES.includes(input.type)) {
      const cat = await prisma.groupeCategorie.findUnique({ where: { id: input.categorieId } });
      if (!cat || cat.type !== input.type) return { ok: false, error: "Catégorie incompatible avec le type." };
    }

    // Fiches par version : les vides disparaissent ; l'état courant est celui de la version la plus récente.
    let fiches: GroupeFicheInput[] | null = null;
    if (input.fiches) {
      const seen = new Set<string>();
      fiches = input.fiches
        .map((f) => ({
          versionId: f.versionId,
          description: clean(f.description),
          dissous: f.dissous,
          raison: f.dissous ? clean(f.raison) : null,
        }))
        .filter((f) => (f.description || f.dissous) && !seen.has(f.versionId) && !!seen.add(f.versionId));
      if (fiches.length) {
        const known = await prisma.version.findMany({
          where: { id: { in: fiches.map((f) => f.versionId) } },
          select: { id: true },
        });
        if (known.length !== fiches.length) return { ok: false, error: "Version inconnue dans les fiches." };
      }
    }
    const latestFiche = fiches?.slice().sort((a, b) => versionRank(b.versionId) - versionRank(a.versionId) || b.versionId.localeCompare(a.versionId))[0];
    const dissous = fiches ? !!latestFiche?.dissous : input.dissous;

    const data = {
      type: input.type,
      statut: input.type === "GROUPE" ? input.statut : null,
      juridiction: input.type === "ENTREPRISE" ? input.juridiction : null,
      dissous,
      matriculeLabel: clean(input.matriculeLabel),
      categorieId: CATEGORIE_TYPES.includes(input.type) ? input.categorieId : null,
      nom,
      slug,
      color: clean(input.color),
      description: clean(input.description),
      imageUrl: clean(input.imageUrl),
      gradeModeleId: input.gradeModeleId,
      ...(sections ? { sectionModeleId } : {}),
    };

    const before = await snapGroupe(id);
    const previousImage = id
      ? (await prisma.groupe.findUnique({ where: { id }, select: { imageUrl: true } }))?.imageUrl
      : null;

    const photoUrl = input.photoUrl === undefined ? undefined : clean(input.photoUrl);
    const previousPhoto =
      id && photoUrl !== undefined
        ? (await prisma.groupePhoto.findUnique({ where: { groupeId: id } }))?.imageUrl
        : null;

    const saved = await prisma.$transaction(async (tx) => {
      const g = id ? await tx.groupe.update({ where: { id }, data }) : await tx.groupe.create({ data });

      // Lien de chaque grade avec le modèle : lien existant gardé, sinon rapprochement par nom.
      const currentLinks = new Map(
        (id ? await tx.groupeGrade.findMany({ where: { groupeId: id }, select: { id: true, modeleItemId: true } }) : []).map(
          (x) => [x.id, x.modeleItemId],
        ),
      );
      const links = matchGradesToModele(
        input.grades.map((gr) => ({ nom: gr.nom, currentItemId: gr.id ? (currentLinks.get(gr.id) ?? null) : null })),
        modeleItems,
      );

      const keep = input.grades.filter((x) => x.id).map((x) => x.id!);
      await tx.groupeGrade.deleteMany({ where: { groupeId: g.id, id: { notIn: keep } } });
      // Renommage en deux temps pour éviter les collisions de nom uniques.
      for (const gr of input.grades.filter((x) => x.id)) {
        await tx.groupeGrade.update({ where: { id: gr.id! }, data: { nom: `__tmp_${gr.id}` } });
      }
      for (const [i, gr] of input.grades.entries()) {
        const gradeData = { nom: gr.nom.trim(), color: clean(gr.color), note: clean(gr.note ?? null), ordre: i, modeleItemId: links[i] };
        if (gr.id) await tx.groupeGrade.update({ where: { id: gr.id }, data: gradeData });
        else await tx.groupeGrade.create({ data: { ...gradeData, groupeId: g.id } });
      }

      if (sections) {
        // Liens avec le modèle : lien existant gardé, sinon rapprochement par nom (sections, puis grades de chaque section).
        const currentSections = id
          ? await tx.groupeSection.findMany({
              where: { groupeId: id },
              select: { id: true, modeleItemId: true, grades: { select: { id: true, modeleGradeId: true } } },
            })
          : [];
        const currentItem = new Map(currentSections.map((x) => [x.id, x.modeleItemId]));
        const currentGrade = new Map(currentSections.flatMap((x) => x.grades.map((y) => [y.id, y.modeleGradeId] as const)));
        const itemLinks = matchGradesToModele(
          sections.map((sc) => ({ nom: sc.nom, currentItemId: sc.id ? (currentItem.get(sc.id) ?? null) : null })),
          sectionModeleItems,
        );

        const keepS = sections.filter((x) => x.id).map((x) => x.id!);
        await tx.groupeSection.deleteMany({ where: { groupeId: g.id, id: { notIn: keepS } } });
        for (const sc of sections.filter((x) => x.id)) {
          await tx.groupeSection.update({ where: { id: sc.id! }, data: { nom: `__tmp_${sc.id}` } });
        }
        for (const [i, sc] of sections.entries()) {
          const sd = { nom: sc.nom.trim(), color: clean(sc.color), ordre: i, modeleItemId: itemLinks[i] };
          const row = sc.id
            ? await tx.groupeSection.update({ where: { id: sc.id }, data: sd })
            : await tx.groupeSection.create({ data: { ...sd, groupeId: g.id } });
          // Grades de la section : même logique que les grades du service.
          const modeleGrades = sectionModeleItems.find((x) => x.id === itemLinks[i])?.grades ?? [];
          const gradeLinks = matchGradesToModele(
            sc.grades.map((gr) => ({ nom: gr.nom, currentItemId: gr.id ? (currentGrade.get(gr.id) ?? null) : null })),
            modeleGrades,
          );
          const keepG = sc.grades.filter((x) => x.id).map((x) => x.id!);
          await tx.groupeSectionGrade.deleteMany({ where: { sectionId: row.id, id: { notIn: keepG } } });
          for (const gr of sc.grades.filter((x) => x.id)) {
            await tx.groupeSectionGrade.update({ where: { id: gr.id! }, data: { nom: `__tmp_${gr.id}` } });
          }
          for (const [k, gr] of sc.grades.entries()) {
            const gd = { nom: gr.nom.trim(), color: clean(gr.color), ordre: k, modeleGradeId: gradeLinks[k] };
            if (gr.id) await tx.groupeSectionGrade.update({ where: { id: gr.id }, data: gd });
            else await tx.groupeSectionGrade.create({ data: { ...gd, sectionId: row.id } });
          }
        }
      }

      if (fiches) {
        await tx.groupeVersion.deleteMany({ where: { groupeId: g.id, versionId: { notIn: fiches.map((f) => f.versionId) } } });
        for (const f of fiches) {
          const row = { description: f.description, dissous: f.dissous, raisonDissolution: f.raison };
          await tx.groupeVersion.upsert({
            where: { groupeId_versionId: { groupeId: g.id, versionId: f.versionId } },
            create: { groupeId: g.id, versionId: f.versionId, ...row },
            update: row,
          });
        }
      }

      if (photoUrl) {
        await tx.groupePhoto.upsert({
          where: { groupeId: g.id },
          create: { groupeId: g.id, imageUrl: photoUrl },
          update: { imageUrl: photoUrl },
        });
      } else if (photoUrl === null) {
        await tx.groupePhoto.deleteMany({ where: { groupeId: g.id } });
      }
      return g;
    }, { timeout: 20000 });

    await cleanupReplacedImage(previousImage, data.imageUrl);
    if (photoUrl !== undefined) await cleanupReplacedImage(previousPhoto, photoUrl);
    await logChange(id ? "edit_groupe" : "add_groupe", saved.nom);
    await recordSave({
      section: "groupes",
      label: saved.nom,
      href: groupeHref(saved),
      before,
      after: await snapGroupe(saved.id),
      noun: "la fiche de",
    });
    await refreshAll();
    return { ok: true, data: { id: saved.id, slug: saved.slug } };
  } catch (e) {
    return failure(e);
  }
}

export async function deleteGroupe(id: string): Promise<ActionResult> {
  try {
    await requireAdmin("groupes");
    const before = await snapGroupe(id);
    const photo = await prisma.groupePhoto.findUnique({ where: { groupeId: id } }).catch(() => null);
    const g = await prisma.groupe.delete({ where: { id }, select: { imageUrl: true, nom: true } });
    await cleanupReplacedImage(g.imageUrl, null);
    await cleanupReplacedImage(photo?.imageUrl, null);
    await logChange("delete_groupe", g.nom);
    await recordSave({ section: "groupes", label: g.nom, before, after: null, noun: "la fiche de" });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/**
 * Fusionne `sourceId` dans `targetId` : les membres passent dans le groupe cible
 * (grades repris par nom, créés si besoin), puis le groupe source est supprimé.
 */
export async function mergeGroupe(sourceId: string, targetId: string): Promise<ActionResult<{ moved: number }>> {
  try {
    await requireAdmin("groupes");
    if (sourceId === targetId) return { ok: false, error: "Choisis un autre groupe." };

    const [source, target] = await Promise.all([
      prisma.groupe.findUnique({ where: { id: sourceId }, select: { nom: true } }),
      prisma.groupe.findUnique({ where: { id: targetId }, select: { nom: true, slug: true, type: true } }),
    ]);
    const moved = await prisma.$transaction(async (tx) => {
      const [srcGrades, tgtGrades] = await Promise.all([
        tx.groupeGrade.findMany({ where: { groupeId: sourceId } }),
        tx.groupeGrade.findMany({ where: { groupeId: targetId } }),
      ]);
      const gradeMap = new Map<string, string>();
      let nextOrdre = tgtGrades.length;
      for (const sg of srcGrades) {
        const match = tgtGrades.find((t) => t.nom.toLowerCase() === sg.nom.toLowerCase());
        const target =
          match ?? (await tx.groupeGrade.create({ data: { groupeId: targetId, nom: sg.nom, color: sg.color, note: sg.note, ordre: nextOrdre++ } }));
        gradeMap.set(sg.id, target.id);
      }

      const members = await tx.characterGroupe.findMany({ where: { groupeId: sourceId } });
      let count = 0;
      for (const m of members) {
        // Plusieurs passages dans un même groupe sont permis : on n'écarte que le doublon exact.
        const clash = await tx.characterGroupe.findFirst({
          where: {
            characterId: m.characterId,
            groupeId: targetId,
            versionId: m.versionId,
            gradeId: m.gradeId ? (gradeMap.get(m.gradeId) ?? null) : null,
            matricule: m.matricule,
          },
        });
        if (clash) {
          await tx.characterGroupe.delete({ where: { id: m.id } });
          continue;
        }
        await tx.characterGroupe.update({
          where: { id: m.id },
          data: { groupeId: targetId, gradeId: m.gradeId ? (gradeMap.get(m.gradeId) ?? null) : null },
        });
        count++;
      }
      await tx.groupe.delete({ where: { id: sourceId } });
      return count;
    }, { timeout: 30000 });

    if (source && target) {
      await recordChange({
        section: "groupes",
        action: `a fusionné ${source.nom} dans`,
        label: target.nom,
        href: groupeHref(target),
        details: [{ champ: "Membres déplacés", avant: null, apres: String(moved) }],
      });
    }
    await refreshAll();
    return { ok: true, data: { moved } };
  } catch (e) {
    return failure(e);
  }
}

// ─── Catégories de l'annuaire (entreprises / services publics / associations) ───────────────

export type CategorieInput = { id: string | null; nom: string };

/** Remplace la liste des catégories d'un type, dans l'ordre donné. Retirer une catégorie met ses groupes sans catégorie. */
export async function saveCategories(type: GroupeType, list: CategorieInput[]): Promise<ActionResult> {
  try {
    await requireAdmin("categories");
    if (!CATEGORIE_TYPES.includes(type)) return { ok: false, error: "Ce type n'a pas de catégories." };
    const names = list.map((c) => c.nom.trim().toLowerCase());
    if (names.some((n) => !n)) return { ok: false, error: "Chaque catégorie doit avoir un nom." };
    if (new Set(names).size !== names.length) return { ok: false, error: "Deux catégories portent le même nom." };

    const readNames = async () =>
      (await prisma.groupeCategorie.findMany({ where: { type }, orderBy: { ordre: "asc" }, select: { nom: true } }))
        .map((c) => c.nom)
        .join("\n") || null;
    const before = await readNames();
    await prisma.$transaction(async (tx) => {
      const keep = list.filter((c) => c.id).map((c) => c.id!);
      await tx.groupeCategorie.deleteMany({ where: { type, id: { notIn: keep } } });
      // Renommage en deux temps pour éviter les collisions de nom uniques.
      for (const c of list.filter((x) => x.id)) {
        await tx.groupeCategorie.update({ where: { id: c.id! }, data: { nom: `__tmp_${c.id}` } });
      }
      for (const [i, c] of list.entries()) {
        const data = { nom: c.nom.trim(), ordre: i };
        if (c.id) await tx.groupeCategorie.update({ where: { id: c.id }, data });
        else await tx.groupeCategorie.create({ data: { ...data, type } });
      }
    }, { timeout: 20000 });

    const after = await readNames();
    if (before !== after) {
      await recordChange({
        section: "modeles",
        action: "a changé les catégories du type",
        label: GROUPE_TYPE_META[type].label,
        href: "/admin/categories",
        details: [{ champ: "Catégories", avant: before, apres: after }],
      });
    }
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
