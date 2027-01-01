"use server";

import { handleFavoriteTargetDeleted, notifyFavoriteUpdated } from "@/lib/favorites";
import { cleanupReplacedImage } from "@/lib/cloudinary-server";
import { requireAdmin } from "@/lib/admin/auth";
import { recordChange, recordSave, snapCharacter } from "@/lib/admin/journal";
import { logChange } from "@/lib/changelog";
import { prisma, type Rediffusion } from "@/lib/db";
import { PARCOURS_TYPES } from "@/lib/groupe-types";
import { detectSoundPlatform } from "@/lib/media-embed";
import type { EtatVie, Prisma, Role } from "@prisma/client";
import { loadSoundFeats, saveCharacterSounds } from "@/lib/sound-feats";
import { ETAT_LABELS } from "@/app/_composents/admin/ui";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type MembershipInput = {
  groupeId: string;
  versionId: string | null;
  gradeId: string | null;
  matricule: string | null;
  note?: string | null; // précision affichée sous le nom dans la hiérarchie du groupe
  sectionIds?: string[]; // services publics
  sectionGrades?: Record<string, string | null>; // grade par section (clé = id de section)
  actuel?: boolean; // second métier actuel, en plus du dernier
};

/** Longueur max d'une note de membre (une courte précision, pas une description). */
const NOTE_MAX = 80;

export type SoundInput = {
  id?: string; // son existant, mis à jour sur place
  titre: string;
  artiste: string | null;
  url: string;
  featIds: string[]; // persos en feat
};

/** `type` = ce que l'autre perso est pour celui-ci ; `inverse` = l'inverse. */
export type RelationInput = { otherId: string; type: string | null; inverse: string | null };

export type CharacterInput = {
  nom: string;
  role: Role | null;
  etatVie: EtatVie;
  description: string | null;
  lienReddifs: Rediffusion[];
  imageUrl: string | null;
  playerId: string | null;
  versionIds: string[];
  memberships: MembershipInput[]; // dans l'ordre chronologique
  sounds: SoundInput[];
  relations: RelationInput[];
};

function validate(input: CharacterInput, selfId: string | null): string | null {
  if (!input.nom.trim()) return "Le nom est requis.";
  for (const m of input.memberships) {
    if (!m.groupeId) return "Chaque ligne de groupe doit avoir un groupe.";
  }
  for (const s of input.sounds) {
    if (!s.titre.trim() || !s.url.trim()) return "Chaque son doit avoir un titre et un lien.";
  }
  const others = new Set<string>();
  for (const r of input.relations) {
    if (!r.otherId) return "Chaque relation doit viser un perso.";
    if (r.otherId === selfId) return "Un perso ne peut pas être en relation avec lui-même.";
    if (others.has(r.otherId)) return "Le même perso est lié deux fois.";
    others.add(r.otherId);
  }
  return null;
}

export async function saveCharacter(
  id: string | null,
  input: CharacterInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAdmin("characters");
    const problem = validate(input, id);
    if (problem) return { ok: false, error: problem };

    const base = {
      nom: input.nom.trim(),
      role: input.role,
      etatVie: input.etatVie,
      description: clean(input.description),
      lienReddifs: input.lienReddifs
        .map((r) => ({ url: r.url.trim(), titre: r.titre?.trim() || null }))
        .filter((r) => r.url) as Prisma.InputJsonValue,
      imageUrl: clean(input.imageUrl),
      playerId: input.playerId || null,
    };

    const before = await snapCharacter(id);
    const previousImage = id
      ? (await prisma.character.findUnique({ where: { id }, select: { imageUrl: true } }))?.imageUrl
      : null;

    const currentFeats = await loadSoundFeats(
      input.sounds.flatMap((s) => (s.id ? [s.id] : [])),
      { includeHidden: true },
    );

    const savedId = await prisma.$transaction(async (tx) => {
      const c = id
        ? await tx.character.update({
            where: { id },
            data: { ...base, versions: { set: input.versionIds.map((v) => ({ id: v })) } },
          })
        : await tx.character.create({
            data: { ...base, versions: { connect: input.versionIds.map((v) => ({ id: v })) } },
          });

      // Groupes : on remplace tout, l'ordre de la liste fait foi.
      await tx.characterGroupe.deleteMany({ where: { characterId: c.id } });
      if (input.memberships.length) {
        // Sections : on ne garde que celles qui appartiennent bien au groupe de la ligne.
        const wantIds = [...new Set(input.memberships.flatMap((m) => m.sectionIds ?? []))];
        const valid = wantIds.length
          ? await tx.groupeSection.findMany({ where: { id: { in: wantIds } }, select: { id: true, groupeId: true } })
          : [];
        const gradeIds = [...new Set(input.memberships.flatMap((m) => Object.values(m.sectionGrades ?? {})).filter(Boolean))] as string[];
        const validGrades = gradeIds.length
          ? await tx.groupeSectionGrade.findMany({ where: { id: { in: gradeIds } }, select: { id: true, sectionId: true } })
          : [];
        const gradeOf = (m: MembershipInput, sectionId: string) => {
          const gid = m.sectionGrades?.[sectionId];
          return gid && validGrades.some((v) => v.id === gid && v.sectionId === sectionId) ? gid : null;
        };
        const sectionsOf = (m: MembershipInput) => {
          const ids = new Set(valid.filter((v) => v.groupeId === m.groupeId).map((v) => v.id));
          return [...new Set(m.sectionIds ?? [])].filter((x) => ids.has(x));
        };
        const base = (m: MembershipInput, i: number) => ({
          characterId: c.id,
          groupeId: m.groupeId,
          versionId: m.versionId || null,
          gradeId: m.gradeId || null,
          matricule: clean(m.matricule),
          note: clean(m.note ?? null)?.slice(0, NOTE_MAX) ?? null,
          ordre: i,
        });
        const plain = input.memberships.map((m, i) => ({ m, i })).filter(({ m }) => sectionsOf(m).length === 0);
        if (plain.length) await tx.characterGroupe.createMany({ data: plain.map(({ m, i }) => base(m, i)) });
        for (const [i, m] of input.memberships.entries()) {
          const ids = sectionsOf(m);
          if (!ids.length) continue;
          await tx.characterGroupe.create({
            data: { ...base(m, i), sections: { create: ids.map((sectionId) => ({ sectionId, ...(gradeOf(m, sectionId) ? { gradeId: gradeOf(m, sectionId) } : {}) })) } },
          });
        }
        // Second métier actuel : un seul, en plus du dernier métier (actuel d'office).
        if (input.memberships.some((m) => m.actuel)) {
          const jobs = await tx.characterGroupe.findMany({
            where: { characterId: c.id, groupe: { type: { in: PARCOURS_TYPES } } },
            orderBy: { ordre: "asc" },
            select: { id: true, ordre: true },
          });
          const second = jobs.slice(0, -1).findLast((j) => input.memberships[j.ordre]?.actuel);
          if (second) await tx.characterGroupeActuel.create({ data: { characterGroupeId: second.id } });
        }
      }

      await saveCharacterSounds(tx, c.id, input.sounds, currentFeats);

      // Relations : une ligne par paire (A < B). Dans la ligne, typeRelation décrit B pour A.
      const existing = await tx.relation.findMany({
        where: { OR: [{ personnageAId: c.id }, { personnageBId: c.id }] },
      });
      const wanted = new Set(input.relations.map((r) => r.otherId));
      const toDelete = existing.filter(
        (r) => !wanted.has(r.personnageAId === c.id ? r.personnageBId : r.personnageAId),
      );
      if (toDelete.length) await tx.relation.deleteMany({ where: { id: { in: toDelete.map((r) => r.id) } } });

      for (const r of input.relations) {
        const selfIsA = c.id < r.otherId;
        const [a, b] = selfIsA ? [c.id, r.otherId] : [r.otherId, c.id];
        const typeRelation = selfIsA ? clean(r.type) : clean(r.inverse);
        const typeRelationInverse = selfIsA ? clean(r.inverse) : clean(r.type);
        await tx.relation.upsert({
          where: { personnageAId_personnageBId: { personnageAId: a, personnageBId: b } },
          update: { typeRelation, typeRelationInverse },
          create: { personnageAId: a, personnageBId: b, typeRelation, typeRelationInverse },
        });
      }

      return c.id;
    }, { timeout: 20000 });

    await cleanupReplacedImage(previousImage, base.imageUrl);
    if (id) await notifyFavoriteUpdated("CHARACTER", id, base.nom);
    await logChange(id ? "edit_info" : "add_global", base.nom, input.versionIds.at(-1));
    await recordSave({
      section: "characters",
      label: base.nom,
      href: `/personnages/${savedId}`,
      before,
      after: await snapCharacter(savedId),
      noun: "la fiche de",
    });
    await refreshAll();
    return { ok: true, data: { id: savedId } };
  } catch (e) {
    return failure(e);
  }
}

export async function deleteCharacter(id: string): Promise<ActionResult> {
  try {
    await requireAdmin("characters");
    const before = await snapCharacter(id);
    const c = await prisma.character.delete({ where: { id }, select: { nom: true, imageUrl: true } });
    await cleanupReplacedImage(c.imageUrl, null);
    await handleFavoriteTargetDeleted("CHARACTER", id, c.nom);
    await logChange("edit_info", c.nom, "Personnage supprimé");
    await recordSave({ section: "characters", label: c.nom, before, after: null, noun: "la fiche de" });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

export async function saveCharacterLocation(id: string, x: number | null, y: number | null): Promise<ActionResult> {
  try {
    await requireAdmin("characters");
    const before = await snapCharacter(id);
    const c = await prisma.character.update({
      where: { id },
      data: { locationX: x, locationY: y },
      select: { nom: true },
    });
    await logChange(x == null ? "edit_lieu" : "add_lieu", c.nom);
    await recordSave({
      section: "characters",
      label: c.nom,
      href: `/personnages/${id}`,
      before,
      after: await snapCharacter(id),
      noun: "la fiche de",
    });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Changement fait sur plusieurs persos d'un coup : une seule ligne au journal, avec leurs noms. */
async function recordBulk(ids: string[], action: string) {
  const chars = await prisma.character
    .findMany({ where: { id: { in: ids } }, orderBy: { nom: "asc" }, select: { nom: true } })
    .catch(() => []);
  const one = chars.length === 1;
  await recordChange({
    section: "characters",
    action,
    label: one ? chars[0].nom : `${chars.length} persos`,
    href: one ? `/personnages/${ids[0]}` : null,
    details: one ? [] : [{ champ: "Persos", avant: null, apres: chars.map((c) => c.nom).join(", ") }],
  });
}

/** Ajoute (ou retire) une version à plusieurs persos d'un coup. */
export async function bulkSetVersion(
  ids: string[],
  versionId: string,
  mode: "add" | "remove",
): Promise<ActionResult<{ count: number }>> {
  try {
    await requireAdmin("characters");
    if (!ids.length || !versionId) return { ok: false, error: "Sélection vide." };
    await prisma.$transaction(
      ids.map((id) =>
        prisma.character.update({
          where: { id },
          data: { versions: mode === "add" ? { connect: { id: versionId } } : { disconnect: { id: versionId } } },
        }),
      ),
    );
    await recordBulk(ids, mode === "add" ? `a ajouté la ${versionId} à` : `a retiré la ${versionId} de`);
    await refreshAll();
    return { ok: true, data: { count: ids.length } };
  } catch (e) {
    return failure(e);
  }
}

/**
 * Titre + artiste d'un son depuis son lien (oEmbed YouTube / SoundCloud / Spotify).
 * Ne lance pas d'erreur : renvoie ce qu'il a pu trouver.
 */
export async function fetchSoundMeta(url: string): Promise<{ titre: string | null; artiste: string | null }> {
  await requireAdmin("characters");
  const platform = detectSoundPlatform(url);
  const endpoint =
    platform === "youtube"
      ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`
      : platform === "soundcloud"
        ? `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`
        : platform === "spotify"
          ? `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`
          : null;
  if (!endpoint) return { titre: null, artiste: null };
  try {
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { titre: null, artiste: null };
    const json = (await res.json()) as { title?: string; author_name?: string };
    let titre = json.title ?? null;
    let artiste = json.author_name ?? null;
    // SoundCloud renvoie « Titre by Artiste ».
    if (platform === "soundcloud" && titre?.includes(" by ")) {
      const i = titre.lastIndexOf(" by ");
      artiste = artiste ?? titre.slice(i + 4);
      titre = titre.slice(0, i);
    }
    return { titre, artiste };
  } catch {
    return { titre: null, artiste: null };
  }
}

export type QuickCharacterInput = {
  nom: string;
  etatVie: EtatVie;
  playerId: string | null;
  description: string | null;
  imageUrl: string | null;
};

export type QuickMembership = {
  id: string;
  groupe: string;
  type: string;
  grade: string | null;
  version: { id: string; color: string } | null;
  actuel: boolean;
};

export type QuickCharacterDetails = {
  description: string;
  memberships: QuickMembership[];
  mentionChars: { id: string; nom: string; pseudo: string | null }[];
};

/** Ce dont le panneau d'édition rapide a besoin en plus de la ligne du tableau (chargé à l'ouverture). */
export async function getQuickCharacterDetails(id: string): Promise<ActionResult<QuickCharacterDetails>> {
  try {
    await requireAdmin("characters");
    const [c, chars] = await Promise.all([
      prisma.character.findUnique({
        where: { id },
        select: {
          description: true,
          groupes: {
            orderBy: { ordre: "asc" },
            select: {
              id: true,
              groupe: { select: { nom: true, type: true } },
              grade: { select: { nom: true } },
              version: { select: { id: true, color: true } },
            },
          },
        },
      }),
      prisma.character.findMany({
        orderBy: { nom: "asc" },
        select: { id: true, nom: true, player: { select: { pseudo: true } } },
      }),
    ]);
    if (!c) return { ok: false, error: "Personnage introuvable." };
    // Requête à part : la table n'existe pas avant la migration.
    const actuels = await prisma.characterGroupeActuel
      .findMany({ where: { characterGroupe: { characterId: id } } })
      .catch(() => []);
    return {
      ok: true,
      data: {
        description: c.description ?? "",
        memberships: c.groupes.map((m) => ({
          id: m.id,
          groupe: m.groupe.nom,
          type: m.groupe.type,
          grade: m.grade?.nom ?? null,
          version: m.version,
          actuel: actuels.some((x) => x.characterGroupeId === m.id),
        })),
        mentionChars: chars.map((x) => ({ id: x.id, nom: x.nom, pseudo: x.player?.pseudo ?? null })),
      },
    };
  } catch (e) {
    return failure(e);
  }
}

/** Édition rapide depuis la liste de l'admin : nom, état, joueur, description et image, sans toucher au reste de la fiche. */
export async function quickUpdateCharacter(id: string, input: QuickCharacterInput): Promise<ActionResult> {
  try {
    await requireAdmin("characters");
    const nom = input.nom.trim();
    if (!nom) return { ok: false, error: "Le nom est requis." };
    const imageUrl = clean(input.imageUrl);
    const before = await snapCharacter(id);
    const previous = await prisma.character.findUnique({ where: { id }, select: { imageUrl: true } });
    await prisma.character.update({
      where: { id },
      data: {
        nom,
        etatVie: input.etatVie,
        playerId: input.playerId,
        description: clean(input.description),
        imageUrl,
      },
    });
    await cleanupReplacedImage(previous?.imageUrl ?? null, imageUrl);
    await notifyFavoriteUpdated("CHARACTER", id, nom);
    await logChange("edit_info", nom);
    await recordSave({
      section: "characters",
      label: nom,
      href: `/personnages/${id}`,
      before,
      after: await snapCharacter(id),
      noun: "la fiche de",
    });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Change l'état (en vie, mort…) de plusieurs persos d'un coup. */
export async function bulkSetEtat(ids: string[], etatVie: EtatVie): Promise<ActionResult<{ count: number }>> {
  try {
    await requireAdmin("characters");
    if (!ids.length) return { ok: false, error: "Sélection vide." };
    const r = await prisma.character.updateMany({ where: { id: { in: ids } }, data: { etatVie } });
    await recordBulk(ids, `a passé en « ${ETAT_LABELS[etatVie]} »`);
    await refreshAll();
    return { ok: true, data: { count: r.count } };
  } catch (e) {
    return failure(e);
  }
}
