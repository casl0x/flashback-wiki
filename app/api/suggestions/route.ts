import { slugify } from "@/lib/admin/slug";
import { splitDescription } from "@/lib/utils";
import { prisma } from "@/lib/db";
import { GROUPE_TYPES, PARCOURS_TYPES, type GroupeType } from "@/lib/groupe-types";
import type {
  CharacterPayload,
  GroupePayload,
  LorePayload,
  ParcoursPassage,
  RelationPayload,
  SoundPayload,
} from "@/lib/suggestion-kinds";
import { auth } from "@clerk/nextjs/server";
import type { EtatVie, Prisma, Role } from "@prisma/client";
import { NextResponse } from "next/server";

// La validation / le refus des propositions se fait dans l'admin
// (Modération, server actions de lib/admin/actions/moderation.ts).

const ROLES: Role[] = ["civil", "illegal"];
const ETATS: EtatVie[] = ["EN_VIE", "MORT", "PARTI", "DISPARU", "PRISON"];

const text = (v: unknown, max = 4000) => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
};

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// public_id Cloudinary uniquement (pas d'URL externe).
const cloudinaryId = (v: unknown) => {
  const raw = text(v, 300);
  return raw && /^[\w\-./]+$/.test(raw) ? raw : null;
};

const httpUrl = (v: unknown) => {
  const raw = text(v, 500);
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
};

/**
 * Passages du parcours proposés : on ne garde que ceux dont le groupe existe (et du bon côté :
 * métier = entreprise / service public) ; une version inconnue est oubliée.
 */
async function parseParcours(
  raw: unknown,
): Promise<{ passages: ParcoursPassage[]; remap: Map<number, number> }> {
  const remap = new Map<number, number>();
  if (!Array.isArray(raw)) return { passages: [], remap };
  const rows = raw
    .slice(0, 30)
    .map((r, i) => [r, i] as const)
    .filter((x): x is readonly [Record<string, unknown>, number] => !!x[0] && typeof x[0] === "object")
    .map(([r, src]) => ({
      src,
      kind: r.kind === "groupe" ? ("groupe" as const) : ("metier" as const),
      groupe: text(r.groupe, 200),
      versionId: text(r.versionId, 32),
      grade: text(r.grade, 100),
      section: text(r.section, 200),
      note: text(r.note, 80),
    }))
    .filter((r): r is typeof r & { groupe: string } => !!r.groupe);
  if (!rows.length) return { passages: [], remap };
  const [groupes, versions] = await Promise.all([
    prisma.groupe.findMany({
      where: { OR: rows.map((r) => ({ nom: { equals: r.groupe, mode: "insensitive" as const } })) },
      select: { nom: true, type: true },
    }),
    prisma.version.findMany({
      where: { id: { in: rows.map((r) => r.versionId).filter((x): x is string => !!x) } },
      select: { id: true },
    }),
  ]);
  const out: ParcoursPassage[] = [];
  for (const r of rows) {
    const g = groupes.find((x) => x.nom.toLowerCase() === r.groupe.toLowerCase());
    if (!g || PARCOURS_TYPES.includes(g.type) !== (r.kind === "metier")) continue;
    const versionId = versions.some((v) => v.id === r.versionId) ? r.versionId : null;
    remap.set(r.src, out.length);
    out.push({
      kind: r.kind,
      groupe: g.nom,
      versionId,
      grade: r.grade,
      // Les sections n'existent que pour les métiers.
      section: r.kind === "metier" ? r.section : null,
      note: r.note,
    });
  }
  return { passages: out, remap };
}

/**
 * Ordre proposé du parcours : `m:<id>` (passage de la fiche) ou `p:<n>` (n-ième passage proposé).
 * On ne garde que les références valides, avec un libellé lisible pour la modération.
 */
async function parseOrdre(
  raw: unknown,
  characterId: string | null,
  passages: ParcoursPassage[],
  remap: Map<number, number>,
): Promise<NonNullable<CharacterPayload["parcoursOrdre"]>> {
  if (!characterId || !Array.isArray(raw)) return [];
  const refs = raw.slice(0, 100).filter((r): r is string => typeof r === "string");
  const ids = refs.filter((r) => /^m:[\w-]{1,64}$/.test(r)).map((r) => r.slice(2));
  const members = ids.length
    ? await prisma.characterGroupe.findMany({
        where: { characterId, id: { in: ids } },
        select: { id: true, versionId: true, groupe: { select: { nom: true } } },
      })
    : [];
  const out: NonNullable<CharacterPayload["parcoursOrdre"]> = [];
  for (const r of refs) {
    if (out.some((x) => x.ref === r)) continue;
    if (r.startsWith("m:")) {
      const m = members.find((x) => x.id === r.slice(2));
      if (m) out.push({ ref: r, label: [m.versionId, m.groupe.nom].filter(Boolean).join(" ") });
    } else if (/^p:\d{1,2}$/.test(r)) {
      const n = remap.get(Number(r.slice(2)));
      if (n === undefined) continue;
      const p = passages[n];
      out.push({ ref: `p:${n}`, label: [p.versionId, p.groupe].filter(Boolean).join(" ") });
    }
  }
  return out;
}

/** Relation, musique ou entreprise/groupe : on valide le type, on range les données dans `payload`. */
async function createOtherSuggestion(
  userId: string,
  kind: "relation" | "sound" | "groupe",
  body: Record<string, unknown>,
) {
  const note = text(body.note, 2000);

  if (kind === "relation") {
    const aId = text(body.aId, 64);
    const bId = text(body.bId, 64);
    const label = text(body.label, 100);
    const inverse = text(body.inverse, 100);
    if (!aId || !bId || !label || !inverse)
      return bad("Choisis deux personnages et la relation dans les deux sens.");
    if (aId === bId) return bad("Un personnage ne peut pas être en relation avec lui-même.");
    const found = await prisma.character.findMany({
      where: { id: { in: [aId, bId] } },
      select: { id: true, nom: true },
    });
    const a = found.find((c) => c.id === aId);
    const b = found.find((c) => c.id === bId);
    if (!a || !b) return bad("Personnage introuvable.");
    const payload: RelationPayload = {
      aId,
      bId,
      aNom: a.nom,
      bNom: b.nom,
      label,
      inverse,
    };
    const s = await prisma.suggestion.create({
      data: {
        clerkUserId: userId,
        kind,
        characterId: a.id,
        nom: `${a.nom} ↔ ${b.nom}`,
        note,
        payload: payload as unknown as Prisma.InputJsonValue,
      },
    });
    return NextResponse.json({ id: s.id });
  }

  if (kind === "sound") {
    const characterId = text(body.characterId, 64);
    const titre = text(body.titre, 200);
    const url = httpUrl(body.url);
    if (!characterId || !titre) return bad("Choisis un personnage et donne le titre.");
    if (!url) return bad("Le lien doit commencer par http:// ou https://.");
    const c = await prisma.character.findUnique({ where: { id: characterId }, select: { id: true } });
    if (!c) return bad("Personnage introuvable.");
    const otherIds = (Array.isArray(body.otherIds) ? body.otherIds : [])
      .map((x) => text(x, 64))
      .filter((x): x is string => !!x && x !== c.id)
      .slice(0, 20);
    const autres = otherIds.length
      ? await prisma.character.findMany({
          where: { id: { in: otherIds } },
          orderBy: { nom: "asc" },
          select: { id: true, nom: true },
        })
      : [];
    const payload: SoundPayload = { titre, artiste: text(body.artiste, 200), url, ...(autres.length ? { autres } : {}) };
    const s = await prisma.suggestion.create({
      data: {
        clerkUserId: userId,
        kind,
        characterId: c.id,
        nom: titre,
        note,
        payload: payload as unknown as Prisma.InputJsonValue,
      },
    });
    return NextResponse.json({ id: s.id });
  }

  if (body.groupeId) return createGroupeEdit(userId, body, note);

  const nom = text(body.nom, 200);
  const type = GROUPE_TYPES.includes(body.type as GroupeType) ? (body.type as GroupeType) : null;
  if (!nom || !type) return bad("Donne un nom et choisis un type.");
  const slug = slugify(nom);
  if (!slug) return bad("Ce nom n'est pas valide.");
  const exists = await prisma.groupe.findFirst({
    where: { OR: [{ slug }, { nom: { equals: nom, mode: "insensitive" } }] },
    select: { nom: true },
  });
  if (exists) return bad(`« ${exists.nom} » existe déjà sur le wiki.`, 409);
  const photoUrl = cloudinaryId(body.photoUrl);
  const payload: GroupePayload = {
    type,
    description: text(body.description),
    ...(photoUrl ? { photoUrl } : {}),
  };
  const s = await prisma.suggestion.create({
    data: {
      clerkUserId: userId,
      kind,
      nom,
      note,
      imageUrl: cloudinaryId(body.imageUrl),
      payload: payload as unknown as Prisma.InputJsonValue,
    },
  });
  return NextResponse.json({ id: s.id });
}

/**
 * Modification d'un groupe existant : description (générale ou de la fiche d'une version), logo,
 * photo d'équipe, explications des grades. On ne garde que ce qui change vraiment.
 */
async function createGroupeEdit(userId: string, body: Record<string, unknown>, note: string | null) {
  const groupeId = text(body.groupeId, 64);
  const g = groupeId
    ? await prisma.groupe.findUnique({
        where: { id: groupeId },
        select: {
          id: true,
          nom: true,
          type: true,
          description: true,
          grades: { select: { id: true, nom: true, note: true } },
        },
      })
    : null;
  if (!g) return bad("Groupe introuvable.");

  // Description : celle de la fiche de la version si elle en a une, sinon la générale.
  const versionId = text(body.versionId, 32);
  const fiche = versionId
    ? await prisma.groupeVersion
        .findUnique({ where: { groupeId_versionId: { groupeId: g.id, versionId } }, select: { description: true } })
        .catch(() => null)
    : null;
  const onFiche = !!fiche?.description?.trim();
  const currentText = onFiche ? fiche!.description! : splitDescription(g.description).histoire;
  const proposed = typeof body.description === "string" ? body.description.trim().slice(0, 4000) : null;
  const description = proposed && proposed !== currentText.trim() ? proposed : null;

  const gradeNotes: NonNullable<GroupePayload["gradeNotes"]> = [];
  if (Array.isArray(body.gradeNotes)) {
    for (const raw of body.gradeNotes.slice(0, 100)) {
      if (!raw || typeof raw !== "object") continue;
      const r = raw as Record<string, unknown>;
      const grade = g.grades.find((x) => x.id === r.gradeId);
      if (!grade || gradeNotes.some((x) => x.gradeId === grade.id)) continue;
      const next = text(r.note, 120);
      if ((grade.note?.trim() || null) === next) continue;
      gradeNotes.push({ gradeId: grade.id, nom: grade.nom, note: next });
    }
  }

  const imageUrl = cloudinaryId(body.imageUrl);
  const photoUrl = cloudinaryId(body.photoUrl);
  if (!description && !imageUrl && !photoUrl && gradeNotes.length === 0)
    return bad("Aucun changement à proposer.");

  const payload: GroupePayload = {
    type: g.type,
    description,
    groupeId: g.id,
    versionId: onFiche ? versionId : null,
    ...(photoUrl ? { photoUrl } : {}),
    ...(gradeNotes.length ? { gradeNotes } : {}),
  };
  const s = await prisma.suggestion.create({
    data: {
      clerkUserId: userId,
      kind: "groupe",
      nom: g.nom,
      note,
      imageUrl,
      payload: payload as unknown as Prisma.InputJsonValue,
    },
  });
  return NextResponse.json({ id: s.id });
}

/**
 * Événement du lore, nouveau ou modifié (`loreEventId`) : titre, résumé, version, clips, persos et
 * groupes liés. Une modification garde l'état complet proposé ; elle doit changer quelque chose.
 */
async function createLoreSuggestion(userId: string, body: Record<string, unknown>) {
  const note = text(body.note, 2000);
  const titre = text(body.titre, 200);
  const resume = text(body.resume, 4000);
  const versionId = text(body.versionId, 32);
  if (!titre || !resume) return bad("Donne un titre et un résumé.");
  if (!versionId) return bad("Choisis une version.");

  const loreEventId = text(body.loreEventId, 64);
  const clipsRaw = Array.isArray(body.clips) ? body.clips.slice(0, 12) : [];
  const clips: LorePayload["clips"] = [];
  for (const raw of clipsRaw) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    if (!text(r.url, 500)) continue;
    const url = httpUrl(r.url);
    if (!url) return bad("Chaque lien de clip doit commencer par http:// ou https://.");
    if (!clips.some((c) => c.url === url)) clips.push({ url, titre: text(r.titre, 150) });
  }
  const characterIds = Array.isArray(body.characterIds)
    ? [...new Set(body.characterIds.filter((x): x is string => typeof x === "string"))].slice(0, 40)
    : [];
  const groupeNoms = Array.isArray(body.groupes)
    ? [...new Set(body.groupes.map((x) => text(x, 200)).filter((x): x is string => !!x))].slice(0, 20)
    : [];

  const [version, event, characters, groupes] = await Promise.all([
    prisma.version.findUnique({ where: { id: versionId }, select: { id: true } }),
    loreEventId
      ? prisma.loreEvent.findUnique({
          where: { id: loreEventId },
          select: {
            id: true,
            kind: true,
            titre: true,
            resume: true,
            versionId: true,
            clips: true,
            characters: { select: { characterId: true } },
            groupes: { select: { groupeId: true } },
          },
        })
      : null,
    characterIds.length
      ? prisma.character.findMany({ where: { id: { in: characterIds } }, select: { id: true, nom: true } })
      : [],
    groupeNoms.length
      ? prisma.groupe.findMany({
          where: { OR: groupeNoms.map((nom) => ({ nom: { equals: nom, mode: "insensitive" as const } })) },
          select: { id: true, nom: true },
        })
      : [],
  ]);
  if (!version) return bad("Version introuvable.");
  if (loreEventId && (!event || event.kind !== "EVENT")) return bad("Événement introuvable.");

  const payload: LorePayload = {
    ...(event ? { loreEventId: event.id } : {}),
    resume,
    clips,
    // Dans l'ordre choisi par l'auteur.
    characters: characterIds
      .map((id) => characters.find((c) => c.id === id))
      .filter((c): c is { id: string; nom: string } => !!c),
    groupes,
  };

  if (event) {
    const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
    const oldClips = JSON.stringify(event.clips ?? []);
    const unchanged =
      event.titre === titre &&
      event.resume.trim() === resume &&
      event.versionId === versionId &&
      JSON.stringify(clips) === oldClips &&
      same(event.characters.map((c) => c.characterId), payload.characters.map((c) => c.id)) &&
      same(event.groupes.map((g) => g.groupeId), payload.groupes.map((g) => g.id));
    if (unchanged) return bad("Aucun changement à proposer.");
  }

  const s = await prisma.suggestion.create({
    data: {
      clerkUserId: userId,
      kind: "lore",
      nom: titre,
      versionId: version.id,
      note,
      payload: payload as unknown as Prisma.InputJsonValue,
    },
  });
  return NextResponse.json({ id: s.id });
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  if (body.kind === "lore") return createLoreSuggestion(userId, body);

  if (body.kind === "relation" || body.kind === "sound" || body.kind === "groupe") {
    return createOtherSuggestion(userId, body.kind, body);
  }

  // Seuls les champs d'une proposition sont acceptés (pas de statut, pas d'auteur…).
  const characterId = text(body.characterId, 64);
  const versionId = text(body.versionId, 32);
  // Version de chaque passage du parcours (métier, groupe) : on ne garde que les versions qui existent.
  const versionMetierId = text(body.versionMetier, 32);
  const versionAutreId = text(body.versionAutre, 32);
  const wantedVersions = [versionId, versionMetierId, versionAutreId].filter((x): x is string => !!x);
  const [character, knownVersions] = await Promise.all([
    characterId ? prisma.character.findUnique({ where: { id: characterId }, select: { id: true } }) : null,
    wantedVersions.length
      ? prisma.version.findMany({ where: { id: { in: wantedVersions } }, select: { id: true } })
      : [],
  ]);
  const known = (id: string | null) => (id && knownVersions.some((v) => v.id === id) ? id : null);
  const version = known(versionId) ? { id: versionId! } : null;
  if (characterId && !character) return NextResponse.json({ error: "Personnage introuvable" }, { status: 400 });

  const role = ROLES.includes(body.role as Role) ? (body.role as Role) : null;
  const etatVie = ETATS.includes(body.etatVie as EtatVie) ? (body.etatVie as EtatVie) : null;

  const image = cloudinaryId(body.imageUrl);
  // Second rattachement (gang, orga…) : le métier garde les colonnes groupe / grade / section.
  const groupeAutre = text(body.groupeAutre, 200);
  const gradeAutre = text(body.gradeAutre, 100);
  // Précision affichée sous le nom dans la hiérarchie (métier / groupe).
  const noteMetier = text(body.noteMetier, 80);
  const noteAutre = text(body.noteAutre, 80);
  const groupe = text(body.groupe, 200);
  const versionMetier = groupe ? known(versionMetierId) : null;
  const versionAutre = groupeAutre ? known(versionAutreId) : null;
  const { passages: parcours, remap } = await parseParcours(body.parcours);
  const parcoursOrdre = await parseOrdre(body.parcoursOrdre, character?.id ?? null, parcours, remap);
  const extra: CharacterPayload = {
    ...(parcours.length ? { parcours } : {}),
    ...(parcoursOrdre.length ? { parcoursOrdre } : {}),
    ...(groupeAutre ? { groupeAutre } : {}),
    ...(versionMetier ? { versionMetier } : {}),
    ...(versionAutre ? { versionAutre } : {}),
    ...(gradeAutre ? { gradeAutre } : {}),
    ...(noteMetier ? { noteMetier } : {}),
    ...(noteAutre ? { noteAutre } : {}),
  };

  const suggestion = await prisma.suggestion.create({
    data: {
      clerkUserId: userId,
      characterId: character?.id ?? null,
      nom: text(body.nom, 200),
      groupe,
      grade: text(body.grade, 100),
      section: text(body.section, 200),
      joueur: text(body.joueur, 200),
      lienReddif: text(body.lienReddif, 500),
      description: text(body.description),
      note: text(body.note, 2000),
      role,
      etatVie,
      versionId: version?.id ?? null,
      imageUrl: image,
      ...(Object.keys(extra).length ? { payload: extra as Prisma.InputJsonValue } : {}),
    },
  });
  return NextResponse.json({ id: suggestion.id });
}
