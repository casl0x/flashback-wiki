import { prisma } from "@/lib/db";
import { groupeHref } from "@/lib/groupe-types";

/** Une ligne de l'historique public des mises à jour du wiki. */
export type ChangelogItem = {
  id: string;
  type: string;
  label: string;
  /** Texte affiché à droite (version, précision…), déjà résolu. */
  detail: string | null;
  /** Lien vers la fiche concernée quand on la retrouve. */
  href: string | null;
  createdAt: string;
};

export type ChangelogPage = { items: ChangelogItem[]; total: number };

/** « site » : annonces de l'équipe ; « wiki » : modifs des fiches ; « all » : les deux. */
export type ChangelogKind = "all" | "site" | "wiki";

// Les modifs des joueurs restent dans l'admin.
const HIDDEN = ["add_player", "edit_player", "delete_player"];
const whereFor = (kind: ChangelogKind) =>
  kind === "site"
    ? { type: "site" }
    : { type: { notIn: kind === "wiki" ? [...HIDDEN, "site"] : HIDDEN } };

const PERSO_TYPES = ["add_global", "edit_info", "add_relation", "edit_relation", "add_lieu", "edit_lieu"];
const GROUPE_TYPES = ["add_groupe", "edit_groupe"];

/** Historique paginé, du plus récent au plus ancien. */
export async function getChangelogPage(
  skip = 0,
  take = 50,
  kind: ChangelogKind = "wiki",
): Promise<ChangelogPage> {
  const WHERE = whereFor(kind);
  const [rows, total, versions] = await Promise.all([
    prisma.changelogEntry.findMany({
      where: WHERE,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.changelogEntry.count({ where: WHERE }),
    prisma.version.findMany({ select: { id: true, label: true } }),
  ]);

  const names = (types: string[]) => [
    ...new Set(rows.filter((r) => types.includes(r.type)).map((r) => r.label)),
  ];
  const persoNames = names(PERSO_TYPES);
  const groupeNames = names(GROUPE_TYPES);

  const [characters, groupes] = await Promise.all([
    persoNames.length
      ? prisma.character.findMany({ where: { nom: { in: persoNames } }, select: { id: true, nom: true } })
      : [],
    groupeNames.length
      ? prisma.groupe.findMany({ where: { nom: { in: groupeNames } }, select: { slug: true, nom: true, type: true } })
      : [],
  ]);

  // Un nom porté par plusieurs fiches reste sans lien : on ne devine pas.
  const unique = <T,>(list: T[], key: (x: T) => string, href: (x: T) => string) => {
    const m = new Map<string, string | null>();
    for (const x of list) m.set(key(x), m.has(key(x)) ? null : href(x));
    return m;
  };
  const charHref = unique(characters, (c) => c.nom, (c) => `/personnages/${c.id}`);
  const groupHref = unique(groupes, (g) => g.nom, (g) => groupeHref(g));
  const versionLabel = new Map(versions.map((v) => [v.id, v.label]));

  const items = rows.map((r): ChangelogItem => {
    let href: string | null = null;
    if (r.detail !== "Personnage supprimé") {
      if (PERSO_TYPES.includes(r.type)) href = charHref.get(r.label) ?? null;
      else if (GROUPE_TYPES.includes(r.type)) href = groupHref.get(r.label) ?? null;
    }
    const detail = r.detail ? (versionLabel.get(r.detail) ?? r.detail) : null;
    return {
      id: r.id,
      type: r.type,
      label: r.label,
      detail,
      href,
      createdAt: r.createdAt.toISOString(),
    };
  });

  return { items, total };
}
