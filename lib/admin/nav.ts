/**
 * Plan de l'admin : menu latéral, fil d'Ariane, palette de recherche et menu « + Créer ».
 *
 * Fichier sans dépendance serveur : importable par les composants client.
 * Chaque entrée porte la section de permissions qui la protège (cf. permissions.ts).
 */
import { canAccess, type AdminLevel, type AdminSection } from "./permissions";

export type NavItem = {
  href: string;
  label: string;
  section: AdminSection;
  /** Autres préfixes d'URL qui rendent l'entrée active (pages regroupées). */
  also?: string[];
  exact?: boolean;
  /** Mots-clés pour la palette de recherche. */
  keywords?: string;
};

export type NavGroup = { title?: string; items: NavItem[] };

export const ADMIN_NAV: NavGroup[] = [
  {
    items: [
      { href: "/admin", label: "Accueil", section: "dashboard", exact: true, keywords: "tableau de bord" },
      { href: "/admin/moderation", label: "Boîte de réception", section: "moderation", keywords: "modération propositions signalements" },
      { href: "/admin/modifications", label: "Modifications", section: "modifications", keywords: "historique journal qui a changé" },
    ],
  },
  {
    title: "Contenu",
    items: [
      { href: "/admin/characters", label: "Personnages", section: "characters", keywords: "persos" },
      { href: "/admin/players", label: "Joueurs", section: "players" },
      { href: "/admin/groupes", label: "Organisations", section: "groupes", keywords: "groupes entreprises services publics associations membres" },
      { href: "/admin/relations", label: "Liens entre groupes", section: "relations", keywords: "organigramme alliés conflit protège fournit issu" },
      { href: "/admin/lore", label: "Lore", section: "lore", keywords: "frise événements" },
      { href: "/admin/versions", label: "Versions", section: "versions" },
      { href: "/admin/clips", label: "Clips Twitch", section: "clips" },
    ],
  },
  {
    title: "Structure",
    items: [
      {
        href: "/admin/grade-modeles",
        label: "Modèles et catégories",
        section: "grade-modeles",
        also: ["/admin/section-modeles", "/admin/categories"],
        keywords: "grades sections catégories",
      },
    ],
  },
  {
    title: "Communauté",
    items: [
      { href: "/admin/creators", label: "Créateurs", section: "creators" },
      { href: "/admin/announcements", label: "Annonces", section: "announcements", keywords: "nouveautés messages" },
      { href: "/admin/polls", label: "Sondages", section: "polls" },
      { href: "/admin/badges", label: "Badges", section: "badges" },
      {
        href: "/admin/evenements",
        label: "Événements et déco",
        section: "evenements",
        keywords: "saisons noël halloween décoration bandeau cosmétiques",
      },
    ],
  },
  {
    title: "Équipe",
    items: [{ href: "/admin/users", label: "Membres et accès", section: "users", keywords: "utilisateurs points rôles" }],
  },
];

/** Le menu filtré selon le niveau de l'admin connecté. */
export function navFor(level: AdminLevel | null | undefined): NavGroup[] {
  return ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => canAccess(level, i.section)) })).filter(
    (g) => g.items.length > 0,
  );
}

const matches = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item.exact) return pathname === item.href;
  return [item.href, ...(item.also ?? [])].some((p) => matches(pathname, p));
}

/** Entrée du menu correspondant à une URL (pour le fil d'Ariane). */
export function navItemFor(pathname: string): { group?: string; item: NavItem } | null {
  for (const g of ADMIN_NAV) {
    for (const item of g.items) {
      if (item.exact ? pathname === item.href : isNavActive(item, pathname)) return { group: g.title, item };
    }
  }
  return null;
}

export type CreateAction = { href: string; label: string; section: AdminSection };

/** Entrées du bouton « + Créer », filtrées ensuite selon le niveau. */
export const CREATE_ACTIONS: CreateAction[] = [
  { href: "/admin/characters/new", label: "Personnage", section: "characters" },
  { href: "/admin/players/new", label: "Joueur", section: "players" },
  { href: "/admin/groupes/new", label: "Organisation", section: "groupes" },
  { href: "/admin/announcements", label: "Annonce", section: "announcements" },
  { href: "/admin/polls", label: "Sondage", section: "polls" },
];
