import "server-only";

import { prisma } from "@/lib/db";
import { clerkName, profilePseudoOf } from "@/lib/display-name";
import { ETAT_LABELS } from "@/app/_composents/admin/ui";
import { GROUPE_JURIDICTION_LABEL, GROUPE_STATUT_LABEL, GROUPE_TYPE_META } from "@/lib/groupe-types";
import { parseClipInputs } from "@/lib/lore";
import { splitDescription, stripFormatting, stripMentions } from "@/lib/utils";
import { auth, currentUser } from "@clerk/nextjs/server";
import type { JournalDetail, JournalSection } from "./journal-kinds";

// Journal des modifications faites dans l'admin (page « Modifications ») : qui, quoi, quand, avant et après.
// Il ne doit jamais empêcher un enregistrement : toute erreur (table absente avant la migration…) est ignorée.

type Entry = {
  section: JournalSection;
  /** Verbe, suivi du libellé : « a changé la photo de » + « Nina Vance ». */
  action: string;
  label: string;
  href?: string | null;
  details?: JournalDetail[];
};

async function author() {
  const { userId } = await auth();
  if (!userId) return null;
  const name = (await profilePseudoOf(userId).catch(() => null)) ?? clerkName((await currentUser()) ?? { username: null, firstName: null });
  return { adminUserId: userId, adminName: name ?? "Quelqu'un" };
}

export async function recordChange(...entries: Entry[]) {
  if (!entries.length) return;
  try {
    const who = await author();
    if (!who) return;
    await prisma.adminChange.createMany({
      data: entries.map((e) => ({
        ...who,
        section: e.section,
        action: e.action,
        label: e.label.slice(0, 200),
        href: e.href ?? null,
        details: (e.details ?? []).slice(0, 30),
      })),
    });
  } catch (err) {
    console.error("Journal des modifications :", err instanceof Error ? err.message : err);
  }
}

// ─── Photographies d'une fiche, avant et après ───────────────────────────────

/** Fiche mise à plat : nom du champ → valeur lisible (null si vide). */
export type Snapshot = Record<string, string | null>;

const text = (v: string | null | undefined) => {
  const t = v ? stripFormatting(stripMentions(v)).trim() : "";
  return t || null;
};
const list = (items: (string | null | undefined)[]) => items.filter(Boolean).join("\n") || null;
// Les images remplacées sont supprimées de Cloudinary : on garde leur identifiant pour voir qu'elle a changé.
const IMAGE_FIELDS = new Set(["Photo", "Logo", "Photo d'équipe"]);

const quiet = <T>(p: Promise<T>) => p.catch(() => null);

export async function snapCharacter(id: string | null | undefined): Promise<Snapshot | null> {
  if (!id) return null;
  const c = await quiet(
    prisma.character.findUnique({
      where: { id },
      include: {
        player: { select: { pseudo: true } },
        versions: { select: { id: true }, orderBy: { id: "asc" } },
        groupes: {
          orderBy: { ordre: "asc" },
          include: {
            groupe: { select: { nom: true } },
            grade: { select: { nom: true } },
            sections: { include: { section: { select: { nom: true } }, grade: { select: { nom: true } } } },
          },
        },
        sounds: { orderBy: { ordre: "asc" }, select: { titre: true, artiste: true } },
        relationsA: { include: { personnageB: { select: { nom: true } } } },
        relationsB: { include: { personnageA: { select: { nom: true } } } },
      },
    }),
  );
  if (!c) return null;
  const d = splitDescription(c.description ?? "");
  return {
    Nom: c.nom,
    État: ETAT_LABELS[c.etatVie],
    Statut: c.role,
    Joueur: c.player?.pseudo ?? null,
    Versions: c.versions.map((v) => v.id).join(", ") || null,
    Photo: c.imageUrl,
    Histoire: text(d.histoire),
    Prison: text(d.prison),
    Mort: text(d.mort),
    Groupes: list(
      c.groupes.map((m) =>
        [
          m.versionId,
          m.groupe.nom,
          m.grade?.nom,
          m.matricule,
          m.note,
          ...m.sections.map((s) => `${s.section.nom}${s.grade ? ` (${s.grade.nom})` : ""}`),
        ]
          .filter(Boolean)
          .join(", "),
      ),
    ),
    Musiques: list(c.sounds.map((s) => [s.titre, s.artiste].filter(Boolean).join(", "))),
    Entourage: list(
      [
        ...c.relationsA.map((r) => `${r.personnageB.nom}${r.typeRelation ? ` : ${r.typeRelation}` : ""}`),
        ...c.relationsB.map((r) => `${r.personnageA.nom}${r.typeRelationInverse ? ` : ${r.typeRelationInverse}` : ""}`),
      ].sort((a, b) => a.localeCompare(b, "fr")),
    ),
    Rediffusions: list(
      (Array.isArray(c.lienReddifs) ? (c.lienReddifs as { url?: string; titre?: string | null }[]) : []).map((r) => r.titre || r.url),
    ),
    Lieu: c.locationX == null ? null : `${Math.round(c.locationX)}, ${Math.round(c.locationY ?? 0)}`,
  };
}

export async function snapPlayer(id: string | null | undefined): Promise<Snapshot | null> {
  if (!id) return null;
  const p = await quiet(prisma.player.findUnique({ where: { id } }));
  if (!p) return null;
  return {
    Pseudo: p.pseudo,
    Photo: p.imageUrl,
    Badges: p.badges.join(", ") || null,
    Chaînes: list(p.chaines),
    Réseaux: list(Object.entries((p.reseaux as Record<string, string> | null) ?? {}).map(([k, v]) => `${k} : ${v}`)),
  };
}

export async function snapGroupe(id: string | null | undefined): Promise<Snapshot | null> {
  if (!id) return null;
  const [g, photo, fiches, sections] = await Promise.all([
    quiet(
      prisma.groupe.findUnique({
        where: { id },
        include: {
          categorie: { select: { nom: true } },
          grades: { orderBy: { ordre: "asc" }, select: { nom: true, note: true } },
        },
      }),
    ),
    quiet(prisma.groupePhoto.findUnique({ where: { groupeId: id } })),
    quiet(prisma.groupeVersion.findMany({ where: { groupeId: id }, orderBy: { versionId: "asc" } })),
    quiet(
      prisma.groupeSection.findMany({
        where: { groupeId: id },
        orderBy: { ordre: "asc" },
        select: { nom: true, grades: { orderBy: { ordre: "asc" }, select: { nom: true } } },
      }),
    ),
  ]);
  if (!g) return null;
  return {
    Nom: g.nom,
    Type: GROUPE_TYPE_META[g.type].label,
    Catégorie: g.categorie?.nom ?? (g.statut ? GROUPE_STATUT_LABEL[g.statut] : null),
    Juridiction: g.juridiction ? GROUPE_JURIDICTION_LABEL[g.juridiction] : null,
    Couleur: g.color,
    Logo: g.imageUrl,
    "Photo d'équipe": photo?.imageUrl ?? null,
    Description: text(splitDescription(g.description ?? "").histoire),
    Dissous: g.dissous ? "Oui" : null,
    Grades: list(g.grades.map((x) => [x.nom, x.note].filter(Boolean).join(", "))),
    Sections: list((sections ?? []).map((s) => `${s.nom}${s.grades.length ? ` : ${s.grades.map((x) => x.nom).join(", ")}` : ""}`)),
    "Fiches par version": list(
      (fiches ?? []).map((f) => `${f.versionId}${f.dissous ? ", dissous" : ""}${f.description ? ` : ${text(f.description)}` : ""}`),
    ),
  };
}

export async function snapLore(id: string | null | undefined): Promise<Snapshot | null> {
  if (!id) return null;
  const e = await quiet(
    prisma.loreEvent.findUnique({
      where: { id },
      include: {
        characters: { select: { character: { select: { nom: true } } } },
        groupes: { select: { groupe: { select: { nom: true } } } },
      },
    }),
  );
  if (!e) return null;
  return {
    Titre: e.titre,
    Version: e.versionId,
    Résumé: text(e.resume),
    Texte: text(e.contenu),
    "Événement majeur": e.major ? "Oui" : null,
    Clips: list(parseClipInputs(e.clips).map((c) => c.titre || c.url)),
    Persos: e.characters.map((c) => c.character.nom).sort().join(", ") || null,
    Groupes: e.groupes.map((c) => c.groupe.nom).sort().join(", ") || null,
  };
}

/** Modèles de grades ou de sections, par id : nom et contenu. */
export async function snapModeles(kind: "grades" | "sections"): Promise<Map<string, Snapshot>> {
  if (kind === "grades") {
    const rows = await quiet(
      prisma.gradeModele.findMany({ include: { grades: { orderBy: { ordre: "asc" }, select: { nom: true } } } }),
    );
    return new Map((rows ?? []).map((m) => [m.id, { Nom: m.nom, Grades: list(m.grades.map((g) => g.nom)) }]));
  }
  const rows = await quiet(
    prisma.sectionModele.findMany({
      include: {
        sections: { orderBy: { ordre: "asc" }, select: { nom: true, grades: { orderBy: { ordre: "asc" }, select: { nom: true } } } },
      },
    }),
  );
  return new Map(
    (rows ?? []).map((m) => [
      m.id,
      {
        Nom: m.nom,
        Sections: list(m.sections.map((s) => `${s.nom}${s.grades.length ? ` : ${s.grades.map((g) => g.nom).join(", ")}` : ""}`)),
      },
    ]),
  );
}

/** Champs qui diffèrent entre deux photographies. */
export function diff(before: Snapshot | null, after: Snapshot | null): JournalDetail[] {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return keys.flatMap((champ) => {
    const a = before?.[champ] ?? null;
    const b = after?.[champ] ?? null;
    if (a === b) return [];
    if (!IMAGE_FIELDS.has(champ)) return [{ champ, avant: a, apres: b }];
    return [{ champ, avant: a ? "Une image" : null, apres: b ? (a ? "Une nouvelle image" : "Une image") : null }];
  });
}

/** « la photo », « les grades »… : pour nommer le seul champ touché. */
const PHRASE: Record<string, string> = {
  Nom: "le nom",
  Pseudo: "le pseudo",
  Titre: "le titre",
  État: "l'état",
  Statut: "le statut",
  Joueur: "le joueur",
  Versions: "les versions",
  Version: "la version",
  Photo: "la photo",
  Logo: "le logo",
  "Photo d'équipe": "la photo d'équipe",
  Histoire: "l'histoire",
  Description: "la description",
  Résumé: "le résumé",
  Texte: "le texte",
  Groupes: "les groupes",
  Musiques: "les musiques",
  Entourage: "l'entourage",
  Rediffusions: "les rediffusions",
  Lieu: "le lieu",
  Badges: "les badges",
  Chaînes: "les chaînes",
  Réseaux: "les réseaux",
  Catégorie: "la catégorie",
  Couleur: "la couleur",
  Grades: "les grades",
  Sections: "les sections",
  "Fiches par version": "les fiches par version",
  Clips: "les clips",
  Persos: "les persos",
};

/** Création, modification (rien n'est noté si rien n'a changé) ou suppression d'une fiche. */
export async function recordSave(e: {
  section: JournalSection;
  label: string;
  href?: string | null;
  before: Snapshot | null;
  after: Snapshot | null;
  /** Ce qu'on crée ou supprime : « la fiche de », « le modèle »… */
  noun: string;
}) {
  const details = diff(e.before, e.after);
  const { section, label, href } = e;
  if (!e.before && !e.after) return;
  if (!e.before) return recordChange({ section, action: `a créé ${e.noun}`, label, href, details });
  if (!e.after) return recordChange({ section, action: `a supprimé ${e.noun}`, label, details });
  if (!details.length) return;
  const only = details.length === 1 ? PHRASE[details[0].champ] : undefined;
  return recordChange({ section, action: only ? `a changé ${only} de` : `a modifié ${e.noun}`, label, href, details });
}

/** Une entrée par modèle créé, modifié ou supprimé. */
export async function recordModeles(before: Map<string, Snapshot>, after: Map<string, Snapshot>, href: string) {
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const [a, b] = [before.get(id) ?? null, after.get(id) ?? null];
    await recordSave({ section: "modeles", label: (b ?? a)?.Nom ?? "", href, before: a, after: b, noun: "le modèle" });
  }
}
