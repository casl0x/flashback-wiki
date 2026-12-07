import "server-only";

import type { EtatVie, Prisma, Role } from "@prisma/client";

export type CharacterFilters = {
  q?: string;
  version?: string;
  etat?: string;
  groupe?: string;
  role?: string;
  /** "1" : fiches incomplètes (sans image, sans joueur ou sans organisation). */
  incomplet?: string;
};

/** Fiche incomplète : sans image, sans joueur lié ou sans aucune organisation. */
export const INCOMPLETE_CHARACTER: Prisma.CharacterWhereInput = {
  OR: [{ imageUrl: null }, { imageUrl: "" }, { playerId: null }, { groupes: { none: {} } }],
};

const ETATS = ["EN_VIE", "MORT", "PARTI", "DISPARU", "PRISON"];

export function characterWhere(f: CharacterFilters): Prisma.CharacterWhereInput {
  const and: Prisma.CharacterWhereInput[] = [];
  const q = f.q?.trim();
  if (q) {
    and.push({
      OR: [
        { nom: { contains: q, mode: "insensitive" } },
        { player: { pseudo: { contains: q, mode: "insensitive" } } },
        { groupes: { some: { groupe: { nom: { contains: q, mode: "insensitive" } } } } },
        { groupes: { some: { grade: { nom: { contains: q, mode: "insensitive" } } } } },
      ],
    });
  }
  if (f.version === "none") and.push({ versions: { none: {} } });
  else if (f.version) and.push({ versions: { some: { id: f.version } } });
  if (f.etat && ETATS.includes(f.etat)) and.push({ etatVie: f.etat as EtatVie });
  if (f.role === "civil" || f.role === "illegal") and.push({ role: f.role as Role });
  if (f.groupe === "none") and.push({ groupes: { none: {} } });
  else if (f.groupe) and.push({ groupes: { some: { groupeId: f.groupe } } });
  if (f.incomplet === "1") and.push(INCOMPLETE_CHARACTER);
  return and.length ? { AND: and } : {};
}

export const characterListInclude = {
  player: { select: { id: true, pseudo: true } },
  versions: { select: { id: true, color: true } },
  groupes: {
    orderBy: { ordre: "asc" },
    include: { groupe: { select: { nom: true } }, grade: { select: { nom: true } } },
  },
} satisfies Prisma.CharacterInclude;

export type CharacterListRow = Prisma.CharacterGetPayload<{ include: typeof characterListInclude }>;

/** « Sergent · SASP » pour la dernière appartenance, sinon le métier. */
export function currentJob(c: CharacterListRow): string | null {
  const last = c.groupes.at(-1);
  if (!last) return null;
  return last.grade ? `${last.grade.nom} · ${last.groupe.nom}` : last.groupe.nom;
}
