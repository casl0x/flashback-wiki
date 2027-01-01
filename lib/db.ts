import { PrismaClient } from "@prisma/client";
import type { EtatAffiche } from "@/lib/etat-vie";

const globalForPrisma = globalThis as unknown as { wikiPrisma: PrismaClient };

/**
 * Pool de connexions par instance. Par défaut Prisma ouvre `num_cpus * 2 + 1`
 * connexions (5 sur Vercel) et abandonne après 10 s d'attente (P2024). Avec
 * Fluid Compute, une instance sert beaucoup de requêtes en parallèle : quand le
 * cache est vidé (revalidateTag("wiki-data")), toutes les pages se recalculent
 * en même temps et se battent pour ces 5 connexions. Le pooler Neon (PgBouncer)
 * accepte bien plus de clients : on élargit le pool, sauf si l'URL fixe déjà
 * ces paramètres.
 */
function datasourceUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has("connection_limit")) url.searchParams.set("connection_limit", "10");
    if (!url.searchParams.has("pool_timeout")) url.searchParams.set("pool_timeout", "20");
    return url.toString();
  } catch {
    return raw;
  }
}

/**
 * En local seulement : après un `git pull`, le client Prisma généré peut être plus vieux que le schéma.
 * Un modèle inconnu vaut alors `undefined` et `prisma.modele.findMany().catch(…)` plante avant le catch.
 * Ici, il répond par une promesse rejetée : les lectures facultatives prennent leur valeur de repli, et
 * le terminal dit quoi faire.
 */
function tolerateOldClient(client: PrismaClient): PrismaClient {
  const warned = new Set<string>();
  return new Proxy(client, {
    get(target, key) {
      const value = Reflect.get(target, key);
      if (typeof value === "function") return value.bind(target);
      if (value !== undefined || typeof key !== "string" || !/^[a-z]/.test(key) || key === "then" || key === "toJSON") {
        return value;
      }
      if (!warned.has(key)) {
        warned.add(key);
        console.warn(`Client Prisma trop ancien (« ${key} » inconnu) : arrête le serveur, puis relance « npm run dev ».`);
      }
      const missing = () => Promise.reject(new Error(`Client Prisma trop ancien : « ${key} » inconnu.`));
      return new Proxy({}, { get: () => missing });
    },
  });
}

const createClient = () => {
  const client = new PrismaClient({ datasourceUrl: datasourceUrl() });
  return process.env.NODE_ENV === "development" ? tolerateOldClient(client) : client;
};

export const prisma = globalForPrisma.wikiPrisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.wikiPrisma = prisma;

/**
 * Exécute une lecture en la retentant (pool saturé, Neon qui se réveille après
 * une veille…) : 2 retries espacés de 400 ms puis 1,2 s. Si ça échoue encore,
 * l'erreur remonte : un problème de base ne doit pas devenir un faux
 * « introuvable » (404) mis en cache par unstable_cache.
 */
export async function withDbRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const delays = [400, 1200];
  for (const delay of delays) {
    try {
      return await fn();
    } catch (error) {
      // Un retry n'est pas (encore) une erreur : simple avertissement d'une ligne,
      // pour ne pas remplir les logs d'erreurs Vercel de pages qui finissent par s'afficher.
      console.warn(`${label} : ${errorCode(error)}, retry dans ${delay} ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  try {
    return await fn();
  } catch (error) {
    console.error(`${label} : échec après ${delays.length} retries`, error);
    throw error;
  }
}

function errorCode(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { code?: unknown; name?: unknown };
    if (typeof e.code === "string") return e.code;
    if (typeof e.name === "string") return e.name;
  }
  return "erreur inconnue";
}

// ─── Player ──────────────────────────────────────────────────────────────────
export type Player = {
  id: string;
  pseudo: string;
  stream: boolean;
  chaines: string[];
  reseaux: Record<string, string>;
  badges: string[];
  imageUrl: string | null;
  createdAt: string;
};

// ─── Version ─────────────────────────────────────────────────────────────────
export type Version = {
  id: string;
  label: string;
  description: string | null;
  color: string | null;
  createdAt: string;
  ordre: number;
  dateDebut: string | null;
  dateFin: string | null;
  imageUrl: string | null;
  enCours: boolean;
};

// ─── Groupe ───────────────────────────────────────────────────────────────────
export type Groupe = {
  id: string;
  slug: string;
  nom: string;
  description: string | null;
  imageUrl: string | null;
  color: string | null;
  createdAt: string;
  type: "GROUPE" | "ENTREPRISE" | "SERVICE_PUBLIC" | "ASSOCIATION";
  statut: "INDE" | "GANG" | "ORGA" | "GM" | "CIVIL" | null;
  dissous: boolean;
  juridiction?: "NORD" | "SUD" | "LES_DEUX" | null;
  categorieId: string | null;
  /** Photo d'équipe (renseignée par fetchWikiData). */
  photoUrl?: string | null;
  /** Nombre de persos distincts (renseigné par fetchWikiData). */
  membersCount?: number;
  /** Nombre de persos distincts par version (renseigné par fetchWikiData). */
  membersByVersion?: Record<string, number>;
  /** Versions où le groupe a eu des membres (renseigné par fetchWikiData). */
  versionIds?: string[];
};

// ─── Character ───────────────────────────────────────────────────────────────
export type Rediffusion = { url: string; titre: string | null };

/** Lit le champ Json `lienReddifs` sans supposer sa forme (valeurs anciennes/corrompues ignorées). */
export function parseRediffusions(value: unknown): Rediffusion[] {
  if (!Array.isArray(value)) return [];
  const out: Rediffusion[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const url = typeof item.url === "string" ? item.url : "";
    if (!url) continue;
    const titre = typeof item.titre === "string" && item.titre ? item.titre : null;
    out.push({ url, titre });
  }
  return out;
}

export type Character = {
  id: string;
  nom: string;
  role: "civil" | "illegal" | null;
  groupes: Pick<Groupe, "id" | "slug" | "nom" | "color">[];
  description: string | null;
  lienReddifs: Rediffusion[];
  imageUrl: string | null;
  playerId: string | null;
  versionId: string | null;
  createdAt: string;
  etatVie: string | null;
  /** État affiché (« Inactif » si en vie hors version en cours), renseigné par fetchWikiData. */
  etat?: EtatAffiche;

  // Relations incluses par /api/data
  player?: Pick<
    Player,
    "id" | "pseudo" | "stream" | "chaines" | "reseaux" | "badges"
  > | null;
  version?: Pick<
    Version,
    "id" | "label" | "color" | "description" | "ordre"
  > | null;
  versions?: Pick<Version, "id" | "label" | "color" | "description" | "ordre">[];
  relations?: LinkedRelation[];

  locationX?: number | null;
  locationY?: number | null;

  // Fiches « autre acteur » du même personnage (liste publique) : pseudos de
  // tous les acteurs, et fiche à montrer en priorité dans la liste.
  acteurs?: string[];
  acteurPrincipalId?: string;
};

export type LinkedRelation = {
  id: string;
  type_relation: string | null;
  linked: {
    id: string;
    nom: string;
    role: "civil" | "illegal" | null;
      groupes: Pick<Groupe, "id" | "slug" | "nom" | "color">[];
    imageUrl: string | null; // ← ajouter
    player_pseudo: string | null;
  };
};

/**
 * Lecture d'une table récente, sans bloquer la page : rend `fallback` si la table n'existe pas encore
 * en base, ou si le client Prisma local n'a pas été régénéré (le modèle est alors `undefined`).
 */
export async function readOptional<T, F>(fn: () => Promise<T>, fallback: F): Promise<T | F> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}
