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
  /** Éléments manquants, séparés par des virgules (ex. « image,joueur ») : la fiche doit tous les manquer. */
  manque?: string;
  /** "1" : persos dont le joueur a le badge « Streamer actif ». */
  streamer?: string;
};

export type MissingKey = "image" | "joueur" | "organisation" | "version" | "rediff";

/** Filtres « il manque… » proposés dans la liste admin des personnages. */
export const MISSING_FILTERS: { key: MissingKey; label: string; where: Prisma.CharacterWhereInput }[] = [
  { key: "image", label: "Sans image", where: { OR: [{ imageUrl: null }, { imageUrl: "" }] } },
  { key: "joueur", label: "Sans joueur", where: { playerId: null } },
  { key: "organisation", label: "Sans organisation", where: { groupes: { none: {} } } },
  { key: "version", label: "Sans version", where: { versions: { none: {} } } },
  { key: "rediff", label: "Sans rediffusion", where: { lienReddifs: { equals: [] } } },
];

/** Lit le paramètre `manque` en ne gardant que les clés connues. */
export function parseMissing(value?: string): MissingKey[] {
  if (!value) return [];
  const keys = new Set(value.split(","));
  return MISSING_FILTERS.filter((m) => keys.has(m.key)).map((m) => m.key);
}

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
  if (f.streamer === "1") and.push({ player: { badges: { has: "streamer" } } });
  const missing = parseMissing(f.manque);
  for (const m of MISSING_FILTERS) if (missing.includes(m.key)) and.push(m.where);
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
