import { notifyFavoriteUpdated } from "@/lib/favorites";
import { cleanupReplacedImage } from "@/lib/cloudinary-server";
import "server-only";

import { invalidateWikiCache } from "@/lib/actions";
import { computeBadges } from "@/lib/badge-thresholds";
import { awardEventRewards } from "@/lib/site-events";
import { syncDiscordRoles } from "@/lib/bot-sync";
import { logChange } from "@/lib/changelog";
import { slugify } from "@/lib/admin/slug";
import { updateDescription } from "@/lib/utils";
import { parseRediffusions, prisma } from "@/lib/db";
import { addProposedSound } from "@/lib/sound-feats";
import { parseSectionPicks } from "@/lib/section-picks";
import { notifyBadgesEarned } from "@/lib/notifications";
import type {
  CharacterPayload,
  GroupePayload,
  LorePayload,
  RelationPayload,
  SoundPayload,
} from "@/lib/suggestion-kinds";
import { parseClipInputs } from "@/lib/lore";
import { revalidatePath } from "next/cache";
import type { Prisma, Suggestion } from "@prisma/client";

/**
 * Applique une proposition acceptée sur le perso visé (ou en crée un),
 * puis crédite son auteur. Adapté au schéma de la refonte :
 * la version est ajoutée aux versions du perso, le groupe devient une
 * nouvelle appartenance pour cette version.
 * Renvoie l'id du perso touché (ou null).
 */
export async function applyAcceptedSuggestion(s: Suggestion): Promise<string | null> {
  if (s.kind === "lore") {
    await applyLoreSuggestion(s);
    await creditAuthor(s);
    return null;
  }
  if (s.kind === "relation" || s.kind === "sound" || s.kind === "groupe") {
    const characterId = await applyOtherSuggestion(s);
    await creditAuthor(s);
    return characterId;
  }
  const [groupe, joueur] = await Promise.all([
    s.groupe
      ? prisma.groupe.findFirst({ where: { nom: { equals: s.groupe.trim(), mode: "insensitive" } } })
      : null,
    s.joueur
      ? prisma.player.findFirst({ where: { pseudo: { equals: s.joueur.trim(), mode: "insensitive" } } })
      : null,
  ]);

  const autre = s.payload as CharacterPayload | null;
  // Version de chaque passage du parcours ; sans précision, celle de la proposition.
  const versionMetier = autre?.versionMetier ?? s.versionId ?? null;
  const versionAutre = autre?.versionAutre ?? s.versionId ?? null;
  // Un passage dans une version y fait apparaître le perso : ces versions s'ajoutent aux siennes.
  const passages = autre?.parcours ?? [];
  const versionIds = [
    ...new Set(
      [
        s.versionId,
        groupe ? versionMetier : null,
        autre?.groupeAutre ? versionAutre : null,
        ...passages.map((p) => p.versionId),
      ].filter((x): x is string => !!x),
    ),
  ];

  const fields = {
    ...(s.description ? { description: s.description } : {}),
    ...(s.role ? { role: s.role } : {}),
    ...(s.etatVie ? { etatVie: s.etatVie } : {}),
    ...(joueur ? { playerId: joueur.id } : {}),
    ...(s.imageUrl ? { imageUrl: s.imageUrl } : {}),
    ...(versionIds.length ? { versions: { connect: versionIds.map((id) => ({ id })) } } : {}),
  };

  let characterId: string | null = null;

  // Un lien de rediffusion proposé s'ajoute à la liste existante du perso,
  // il ne la remplace pas (le champ est un Json, pas un tableau scalaire :
  // on ne peut pas faire un simple `push`, on relit puis on réécrit tout).
  if (s.characterId) {
    let lienReddifsUpdate: Prisma.InputJsonValue | undefined;
    if (s.lienReddif) {
      const current = await prisma.character.findUnique({
        where: { id: s.characterId },
        select: { lienReddifs: true },
      });
      lienReddifsUpdate = [
        ...parseRediffusions(current?.lienReddifs),
        { url: s.lienReddif, titre: null },
      ] as Prisma.InputJsonValue;
    }
    const previousImage = s.imageUrl
      ? (await prisma.character.findUnique({ where: { id: s.characterId }, select: { imageUrl: true } }))?.imageUrl
      : null;
    const c = await prisma.character.update({
      where: { id: s.characterId },
      data: {
        ...(s.nom ? { nom: s.nom } : {}),
        ...fields,
        ...(lienReddifsUpdate ? { lienReddifs: lienReddifsUpdate } : {}),
      },
    });
    characterId = c.id;
    await notifyFavoriteUpdated("CHARACTER", c.id, c.nom);
    await cleanupReplacedImage(previousImage, s.imageUrl);
    await logChange("edit_info", c.nom);
  } else if (s.nom) {
    const c = await prisma.character.create({
      data: {
        nom: s.nom,
        ...fields,
        ...(s.lienReddif
          ? { lienReddifs: [{ url: s.lienReddif, titre: null }] as Prisma.InputJsonValue }
          : {}),
      },
    });
    characterId = c.id;
    await prisma.suggestion.update({ where: { id: s.id }, data: { characterId: c.id } });
    await logChange("add_global", c.nom, s.versionId ?? undefined);
  }

  if (characterId) {
    if (groupe)
      await applyMembership(characterId, groupe, s.grade, s.section, versionMetier, autre?.noteMetier ?? null);
    // Second rattachement : un gang, une orga… (le métier est dans les colonnes de la proposition).
    if (autre?.groupeAutre) {
      const g2 = await prisma.groupe.findFirst({
        where: { nom: { equals: autre.groupeAutre.trim(), mode: "insensitive" } },
      });
      if (g2)
        await applyMembership(
          characterId,
          g2,
          autre.gradeAutre ?? null,
          null,
          versionAutre,
          autre.noteAutre ?? null,
        );
    }
  }

  // Passages ajoutés au parcours, dans l'ordre de la proposition (groupe retrouvé par son nom).
  if (characterId && passages.length) {
    const found = await prisma.groupe.findMany({
      where: { OR: passages.map((p) => ({ nom: { equals: p.groupe.trim(), mode: "insensitive" as const } })) },
    });
    const passageIds: (string | null)[] = [];
    for (const p of passages) {
      const g = found.find((x) => x.nom.toLowerCase() === p.groupe.trim().toLowerCase());
      passageIds.push(
        g
          ? await applyMembership(characterId, g, p.grade, p.section, p.versionId ?? s.versionId ?? null, p.note)
          : null,
      );
    }
    if (autre?.parcoursOrdre?.length) await applyOrdre(characterId, autre.parcoursOrdre, passageIds);
  } else if (characterId && autre?.parcoursOrdre?.length) {
    await applyOrdre(characterId, autre.parcoursOrdre, []);
  }

  await creditAuthor(s);

  if (characterId) await invalidateWikiCache();
  return characterId;
}

/**
 * Range le parcours dans l'ordre proposé (`ordre` des appartenances, comme l'éditeur de l'admin).
 * Les passages que l'ordre ne cite pas (ajoutés depuis par la modération…) gardent leur rang relatif, à la fin.
 */
async function applyOrdre(
  characterId: string,
  ordre: { ref: string }[],
  passageIds: (string | null)[],
): Promise<void> {
  const all = await prisma.characterGroupe.findMany({
    where: { characterId },
    orderBy: { ordre: "asc" },
    select: { id: true, ordre: true },
  });
  const known = new Set(all.map((m) => m.id));
  const wanted: string[] = [];
  for (const { ref } of ordre) {
    const id = ref.startsWith("p:") ? passageIds[Number(ref.slice(2))] : ref.slice(2);
    if (id && known.has(id) && !wanted.includes(id)) wanted.push(id);
  }
  if (!wanted.length) return;
  const final = [...wanted, ...all.map((m) => m.id).filter((id) => !wanted.includes(id))];
  const current = new Map(all.map((m) => [m.id, m.ordre]));
  await prisma.$transaction(
    final
      .map((id, i) => [id, i] as const)
      .filter(([id, i]) => current.get(id) !== i)
      .map(([id, i]) => prisma.characterGroupe.update({ where: { id }, data: { ordre: i } })),
  );
}

/**
 * Rattache le perso à un groupe (métier ou groupe illégal) : si l'appartenance existe déjà
 * (cette version si elle est précisée, sinon la dernière), on la complète au lieu d'en créer une deuxième.
 */
async function applyMembership(
  characterId: string,
  groupe: { id: string },
  gradeNom: string | null,
  sectionText: string | null,
  versionId: string | null,
  note: string | null = null,
): Promise<string> {
  // Passage sans version dans ce groupe : la version proposée vient le compléter (pas de doublon).
  const existing =
    (await prisma.characterGroupe.findFirst({
      where: { characterId, groupeId: groupe.id, ...(versionId ? { versionId } : {}) },
      orderBy: { ordre: "desc" },
    })) ??
    (versionId
      ? await prisma.characterGroupe.findFirst({
          where: { characterId, groupeId: groupe.id, versionId: null },
          orderBy: { ordre: "desc" },
        })
      : null);
  // Grade du groupe repris par nom (insensible à la casse) ; sinon laissé vide pour le modérateur.
  const grade = gradeNom
    ? await prisma.groupeGrade.findFirst({
        where: { groupeId: groupe.id, nom: { equals: gradeNom.trim(), mode: "insensitive" } },
      })
    : null;
  let membershipId: string;
  if (existing) {
    membershipId = existing.id;
    const setVersion = !!versionId && existing.versionId !== versionId;
    if (grade || note || setVersion) {
      await prisma.characterGroupe.update({
        where: { id: existing.id },
        data: {
          ...(grade ? { gradeId: grade.id } : {}),
          ...(note ? { note } : {}),
          ...(setVersion ? { versionId } : {}),
        },
      });
    }
  } else {
    const last = await prisma.characterGroupe.aggregate({
      where: { characterId },
      _max: { ordre: true },
    });
    const created = await prisma.characterGroupe.create({
      data: {
        characterId,
        groupeId: groupe.id,
        versionId,
        gradeId: grade?.id ?? null,
        note,
        ordre: (last._max.ordre ?? -1) + 1,
      },
    });
    membershipId = created.id;
  }

  // Sections (services publics) : « Section › Grade, Section » ; les noms inconnus sont ignorés.
  const wanted = parseSectionPicks(sectionText ?? "");
  if (!wanted.length) return membershipId;
  try {
    const found = await prisma.groupeSection.findMany({
      where: {
        groupeId: groupe.id,
        OR: wanted.map((w) => ({ nom: { equals: w.section, mode: "insensitive" as const } })),
      },
      select: { id: true, nom: true, grades: { select: { id: true, nom: true } } },
    });
    for (const x of found) {
      const w = wanted.find((y) => y.section.toLowerCase() === x.nom.toLowerCase());
      const g = w?.grade
        ? x.grades.find((y) => y.nom.toLowerCase() === w.grade!.toLowerCase())
        : null;
      await prisma.characterGroupeSection.upsert({
        where: { characterGroupeId_sectionId: { characterGroupeId: membershipId, sectionId: x.id } },
        create: { characterGroupeId: membershipId, sectionId: x.id, gradeId: g?.id ?? null },
        // Une section déjà là garde son grade, sauf si la proposition en précise un.
        update: g ? { gradeId: g.id } : {},
      });
    }
  } catch {
    // Tables des sections absentes : la proposition est appliquée sans.
  }
  return membershipId;
}

/**
 * Événement du lore : création en fin de sa version, ou modification de l'événement visé
 * (qui passe en fin de la nouvelle version s'il en change). Persos et groupes supprimés depuis sont ignorés.
 */
async function applyLoreSuggestion(s: Suggestion): Promise<void> {
  const p = s.payload as LorePayload | null;
  if (!p || !s.nom || !s.versionId) throw new Error("Proposition de lore sans données.");
  const versionId = s.versionId;
  const [characters, groupes] = await Promise.all([
    prisma.character.findMany({ where: { id: { in: p.characters.map((c) => c.id) } }, select: { id: true } }),
    prisma.groupe.findMany({ where: { id: { in: p.groupes.map((g) => g.id) } }, select: { id: true } }),
  ]);
  const base = {
    kind: "EVENT" as const,
    titre: s.nom,
    resume: p.resume,
    contenu: null,
    clips: parseClipInputs(p.clips) as unknown as Prisma.InputJsonValue,
    versionId,
  };
  const links = {
    characters: { create: characters.map((c) => ({ characterId: c.id })) },
    groupes: { create: groupes.map((g) => ({ groupeId: g.id })) },
  };
  const endOf = async (tx: Prisma.TransactionClient) =>
    ((await tx.loreEvent.aggregate({ where: { versionId }, _max: { ordre: true } }))._max.ordre ?? -1) + 1;

  await prisma.$transaction(async (tx) => {
    if (!p.loreEventId) {
      await tx.loreEvent.create({ data: { ...base, ordre: await endOf(tx), ...links } });
      return;
    }
    const previous = await tx.loreEvent.findUnique({
      where: { id: p.loreEventId },
      select: { versionId: true },
    });
    if (!previous) throw new Error("L'événement visé n'existe plus.");
    await tx.loreEventCharacter.deleteMany({ where: { loreEventId: p.loreEventId } });
    await tx.loreEventGroupe.deleteMany({ where: { loreEventId: p.loreEventId } });
    await tx.loreEvent.update({
      where: { id: p.loreEventId },
      data: {
        ...base,
        ...(previous.versionId !== versionId ? { ordre: await endOf(tx) } : {}),
        ...links,
      },
    });
  });
  await logChange(p.loreEventId ? "edit_lore" : "add_lore", s.nom);
  revalidatePath("/explorer/lore");
  await invalidateWikiCache();
}

/** Points, compteur et badges de l'auteur d'une proposition acceptée. */
async function creditAuthor(s: Suggestion): Promise<void> {
  if (s.clerkUserId) {
    const before = await prisma.userProfile.findUnique({
      where: { clerkUserId: s.clerkUserId },
      select: { badges: true },
    });
    const updated = await prisma.userProfile.upsert({
      where: { clerkUserId: s.clerkUserId },
      create: { clerkUserId: s.clerkUserId, totalPoints: 10, acceptedCount: 1 },
      update: { totalPoints: { increment: 10 }, acceptedCount: { increment: 1 } },
    });
    const existing = before?.badges ?? [];
    // Une contribution validée pendant un événement fait aussi gagner son badge.
    const computed = [
      ...computeBadges(updated.totalPoints),
      ...(await awardEventRewards(s.clerkUserId, new Date())),
    ];
    const merged = [...new Set([...existing, ...computed])];
    await prisma.userProfile.update({ where: { clerkUserId: s.clerkUserId }, data: { badges: merged } });
    const earned = computed.filter((b) => !existing.includes(b));
    if (earned.length) {
      await notifyBadgesEarned(s.clerkUserId, earned);
      await syncDiscordRoles(s.clerkUserId);
    }
  }
}

/** Relation, musique ou groupe : crée l'élément proposé. Renvoie le perso touché, s'il y en a un. */
async function applyOtherSuggestion(s: Suggestion): Promise<string | null> {
  if (s.kind === "relation") {
    const p = s.payload as RelationPayload | null;
    if (!p) throw new Error("Proposition de relation sans données.");
    // Une ligne par paire (A < B) ; typeRelation décrit B pour A.
    const aFirst = p.aId < p.bId;
    const [a, b] = aFirst ? [p.aId, p.bId] : [p.bId, p.aId];
    const typeRelation = aFirst ? p.label : p.inverse;
    const typeRelationInverse = aFirst ? p.inverse : p.label;
    await prisma.relation.upsert({
      where: { personnageAId_personnageBId: { personnageAId: a, personnageBId: b } },
      update: { typeRelation, typeRelationInverse },
      create: { personnageAId: a, personnageBId: b, typeRelation, typeRelationInverse },
    });
    await logChange("add_relation", s.nom ?? `${p.aNom} ↔ ${p.bNom}`);
    await invalidateWikiCache();
    return p.aId;
  }

  if (s.kind === "sound") {
    const p = s.payload as SoundPayload | null;
    if (!p || !s.characterId) throw new Error("Proposition de musique sans données.");
    // Un perso supprimé depuis la proposition est ignoré.
    const autres = await prisma.character.findMany({
      where: { id: { in: (p.autres ?? []).map((c) => c.id) } },
      select: { id: true },
    });
    const { characterId } = s;
    await prisma.$transaction((tx) => addProposedSound(tx, characterId, { ...p, featIds: autres.map((c) => c.id) }));
    await invalidateWikiCache();
    return s.characterId;
  }

  const p = s.payload as GroupePayload | null;
  if (p?.groupeId) {
    await applyGroupeEdit(s, p);
    return null;
  }
  if (!p || !s.nom) throw new Error("Proposition de groupe sans données.");
  const slug = slugify(s.nom);
  const taken = await prisma.groupe.findFirst({
    where: { OR: [{ slug }, { nom: { equals: s.nom, mode: "insensitive" } }] },
    select: { nom: true },
  });
  if (taken) throw new Error(`« ${taken.nom} » existe déjà : refuse la proposition ou fusionne à la main.`);
  await prisma.groupe.create({
    data: {
      nom: s.nom,
      slug,
      type: p.type,
      description: p.description,
      imageUrl: s.imageUrl,
      ...(p.photoUrl ? { photo: { create: { imageUrl: p.photoUrl } } } : {}),
    },
  });
  await invalidateWikiCache();
  return null;
}

/** Modification d'un groupe existant : description, logo, photo d'équipe et explications de grades proposés. */
async function applyGroupeEdit(s: Suggestion, p: GroupePayload): Promise<void> {
  const g = await prisma.groupe.findUnique({
    where: { id: p.groupeId! },
    select: { id: true, nom: true, description: true, imageUrl: true },
  });
  if (!g) throw new Error("Le groupe visé n'existe plus.");
  const oldPhoto = p.photoUrl
    ? (await prisma.groupePhoto.findUnique({ where: { groupeId: g.id } }))?.imageUrl
    : null;

  await prisma.$transaction(async (tx) => {
    if (p.description) {
      if (p.versionId) {
        // La version affichée avait sa propre description : c'est elle qui change.
        await tx.groupeVersion.upsert({
          where: { groupeId_versionId: { groupeId: g.id, versionId: p.versionId } },
          update: { description: p.description },
          create: { groupeId: g.id, versionId: p.versionId, description: p.description },
        });
      } else {
        await tx.groupe.update({
          where: { id: g.id },
          data: { description: updateDescription(g.description, { histoire: p.description }) },
        });
      }
    }
    if (s.imageUrl) await tx.groupe.update({ where: { id: g.id }, data: { imageUrl: s.imageUrl } });
    if (p.photoUrl) {
      await tx.groupePhoto.upsert({
        where: { groupeId: g.id },
        update: { imageUrl: p.photoUrl },
        create: { groupeId: g.id, imageUrl: p.photoUrl },
      });
    }
    // Grades supprimés ou déplacés depuis : la mise à jour ne touche que ceux encore dans ce groupe.
    for (const gn of p.gradeNotes ?? []) {
      await tx.groupeGrade.updateMany({ where: { id: gn.gradeId, groupeId: g.id }, data: { note: gn.note } });
    }
  });

  await cleanupReplacedImage(s.imageUrl ? g.imageUrl : null, s.imageUrl);
  await cleanupReplacedImage(oldPhoto, p.photoUrl);
  await logChange("edit_groupe", g.nom);
  await invalidateWikiCache();
}
