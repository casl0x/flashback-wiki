import "server-only";

import { parseRediffusions, prisma } from "@/lib/db";
import { GROUPE_TYPE_META } from "@/lib/groupe-types";
import { parseClipInputs } from "@/lib/lore";
import {
  passageText,
  suggestionKindLabel,
  type CharacterPayload,
  type GroupePayload,
  type LorePayload,
  type RelationPayload,
  type SoundPayload,
} from "@/lib/suggestion-kinds";
import { splitDescription, stripMentions } from "@/lib/utils";
import { clerkClient } from "@clerk/nextjs/server";
import type { AdminLevel } from "./permissions";

export type ModTab = "propositions" | "creations" | "signalements" | "liens";

export const MOD_TABS: { key: ModTab; label: string }[] = [
  { key: "propositions", label: "Propositions" },
  { key: "creations", label: "Créations" },
  { key: "signalements", label: "Signalements" },
  { key: "liens", label: "Liens joueur" },
];

/** Onglets de modération accessibles : les éditeurs n'ont que les Propositions. */
export function allowedModTabs(level: AdminLevel | null | undefined): ModTab[] {
  return level === "admin" ? MOD_TABS.map((t) => t.key) : ["propositions"];
}

/**
 * Compte les éléments en attente que personne n'a encore pris : ce sont eux qui font le badge
 * de la boîte de réception. `level` limite le total aux onglets accessibles.
 */
export async function countPending(level: AdminLevel | null | undefined = "admin") {
  const claims = await prisma.moderationClaim.findMany({ select: { tab: true, itemId: true } });
  const taken = (tab: ModTab) => ({
    notIn: claims.filter((c) => c.tab === tab).map((c) => c.itemId),
  });
  const [propositions, creations, signalements, liens] = await Promise.all([
    prisma.suggestion.count({ where: { status: "pending", id: taken("propositions") } }),
    prisma.creatorPost.count({ where: { status: "pending", id: taken("creations") } }),
    prisma.report.count({ where: { status: "pending", id: taken("signalements") } }),
    prisma.playerLinkRequest.count({ where: { status: "pending", id: taken("liens") } }),
  ]);
  const counts = { propositions, creations, signalements, liens };
  const total = allowedModTabs(level).reduce((n, t) => n + counts[t], 0);
  return { ...counts, total };
}

/** Un élément pris par un autre admin est verrouillé : seul celui qui l'a pris peut le traiter. */
export async function assertNotClaimedByOther(tab: ModTab, itemId: string, userId: string) {
  const c = await prisma.moderationClaim.findUnique({ where: { tab_itemId: { tab, itemId } } });
  if (c && c.adminUserId !== userId) throw new Error(`${c.adminName} s’occupe déjà de cet élément.`);
}

/** Prend l'élément au nom de cet admin s'il n'est encore pris par personne. */
export async function claimIfFree(tab: ModTab, itemId: string, userId: string) {
  const name = (await displayNames([userId])).get(userId) ?? "Admin";
  await prisma.moderationClaim.createMany({
    data: [{ tab, itemId, adminUserId: userId, adminName: name }],
    skipDuplicates: true,
  });
}

/** Nom affichable d'un compte : pseudo du profil, sinon nom Clerk. */
export async function displayNames(
  clerkIds: (string | null | undefined)[],
): Promise<Map<string, string>> {
  const ids = [...new Set(clerkIds.filter((x): x is string => !!x))];
  const map = new Map<string, string>();
  if (!ids.length) return map;

  const profiles = await prisma.userProfile.findMany({
    where: { clerkUserId: { in: ids } },
    select: { clerkUserId: true, pseudo: true },
  });
  for (const p of profiles) if (p.pseudo) map.set(p.clerkUserId, p.pseudo);

  const missing = ids.filter((id) => !map.has(id));
  if (missing.length) {
    try {
      const client = await clerkClient();
      const { data } = await client.users.getUserList({
        userId: missing.slice(0, 100),
        limit: 100,
      });
      for (const u of data)
        map.set(u.id, u.username ?? u.firstName ?? "Utilisateur");
    } catch {
      // Clerk indisponible : on affiche « Utilisateur ».
    }
  }
  return map;
}

export type QueueItem = {
  id: string;
  tab: ModTab;
  kind: string; // libellé court : MODIFICATION, NOUVEAU PERSO, ARTISTE · POST…
  color: string;
  title: string;
  author: string;
  createdAt: string;
  /** Proposition : type pour le filtre (modification, nouveau, relation, musique, groupe). */
  type?: string;
  /** Proposition : l'auteur a répondu à une question, en attente d'une suite côté admin. */
  replied?: boolean;
  /** Admin qui s'en occupe (null = pas encore pris en charge). */
  claim?: { userId: string; name: string } | null;
};

const CREATOR_KIND_LABEL: Record<string, string> = {
  ARTISTE: "ARTISTE",
  EDITEUR: "ÉDITEUR",
  BESTOF: "BEST-OF",
};

const COLORS = {
  edit: "#F6B26B",
  add: "#8AB4FF",
  art: "#E5A3F0",
  link: "#6EE7A0",
  report: "#FF8A8E",
};

/** File d'attente d'un onglet, avec qui s'occupe de chaque élément. */
export async function loadQueue(tab: ModTab, take = 50): Promise<QueueItem[]> {
  const items = await loadQueueItems(tab, take);
  if (!items.length) return items;
  const claims = await prisma.moderationClaim.findMany({
    where: { tab, itemId: { in: items.map((i) => i.id) } },
  });
  const byItem = new Map(claims.map((c) => [c.itemId, c]));
  return items.map((i) => {
    const c = byItem.get(i.id);
    return { ...i, claim: c ? { userId: c.adminUserId, name: c.adminName } : null };
  });
}

async function loadQueueItems(tab: ModTab, take: number): Promise<QueueItem[]> {
  if (tab === "propositions") {
    const rows = await prisma.suggestion.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      take,
      include: {
        character: { select: { nom: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1, select: { fromAdmin: true } },
      },
    });
    const names = await displayNames(rows.map((r) => r.clerkUserId));
    return rows.map((r) => ({
      id: r.id,
      tab,
      replied: r.messages[0] ? !r.messages[0].fromAdmin : false,
      type:
        r.kind === "relation"
          ? "relation"
          : r.kind === "sound"
            ? "musique"
            : r.kind === "lore"
              ? "lore"
            : r.kind === "groupe"
              ? "groupe"
              : r.characterId
                ? "modification"
                : "nouveau",
      kind: suggestionKindLabel(r).label,
      color: suggestionKindLabel(r).color,
      title: (r.kind === "character" ? r.character?.nom : null) ?? r.nom ?? "Sans nom",
      author: (r.clerkUserId && names.get(r.clerkUserId)) || "Utilisateur",
      createdAt: r.createdAt.toISOString(),
    }));
  }

  if (tab === "creations") {
    const rows = await prisma.creatorPost.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      take,
      include: {
        creatorRole: {
          include: { userProfile: { select: { clerkUserId: true } } },
        },
        characters: { include: { character: { select: { nom: true } } } },
      },
    });
    const names = await displayNames(
      rows.map((r) => r.creatorRole.userProfile.clerkUserId),
    );
    return rows.map((r) => ({
      id: r.id,
      tab,
      kind: `${CREATOR_KIND_LABEL[r.type]} · POST`,
      color: COLORS.art,
      title:
        r.characters.map((c) => c.character.nom).join(", ") ||
        r.caption ||
        "Création",
      author: names.get(r.creatorRole.userProfile.clerkUserId) ?? "Utilisateur",
      createdAt: r.createdAt.toISOString(),
    }));
  }

  if (tab === "signalements") {
    const rows = await prisma.report.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      take,
    });
    const names = await displayNames(rows.map((r) => r.reporterClerkUserId));
    return rows.map((r) => ({
      id: r.id,
      tab,
      kind:
        r.targetType === "POST"
          ? "SIGNALEMENT · CRÉATION"
          : "SIGNALEMENT · PROFIL",
      color: COLORS.report,
      title: r.reason || "Sans motif précisé",
      author:
        (r.reporterClerkUserId && names.get(r.reporterClerkUserId)) ||
        "Utilisateur",
      createdAt: r.createdAt.toISOString(),
    }));
  }

  const rows = await prisma.playerLinkRequest.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    take,
    include: {
      player: { select: { pseudo: true } },
      userProfile: { select: { clerkUserId: true } },
    },
  });
  const names = await displayNames(rows.map((r) => r.userProfile.clerkUserId));
  return rows.map((r) => {
    const who = names.get(r.userProfile.clerkUserId) ?? "Utilisateur";
    return {
      id: r.id,
      tab: "liens" as const,
      kind: "LIEN JOUEUR",
      color: COLORS.link,
      title: `${who} → ${r.player.pseudo}`,
      author: who,
      createdAt: r.createdAt.toISOString(),
    };
  });
}

// ─── Détail d'une proposition : tableau avant / après ───────────────────────

export type DiffRow = { field: string; before: string; after: string };

const ETAT: Record<string, string> = {
  EN_VIE: "En vie",
  MORT: "Mort·e",
  PARTI: "Parti·e",
  DISPARU: "Disparu·e",
  PRISON: "En prison",
};
const ROLE: Record<string, string> = { civil: "Civil", illegal: "Illégal" };

export async function loadSuggestionDetail(id: string) {
  const s = await prisma.suggestion.findUnique({
    where: { id },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      version: { select: { id: true, label: true } },
      character: {
        include: {
          player: { select: { pseudo: true } },
          versions: { select: { id: true } },
          groupes: { include: { groupe: { select: { nom: true } } } },
        },
      },
    },
  });
  if (!s) return null;
  const c = s.character;
  const author = s.clerkUserId
    ? (await displayNames([s.clerkUserId])).get(s.clerkUserId)
    : null;

  const rows: DiffRow[] = [];
  // Logo actuel d'un groupe dont on propose la modification (comparaison avec le logo proposé).
  let groupeImage: string | null = null;
  // Photo d'équipe proposée pour un groupe, et l'actuelle si elle existe.
  let photoUrl: string | null = null;
  let currentPhotoUrl: string | null = null;
  const push = (
    field: string,
    before: string | null | undefined,
    after: string | null | undefined,
  ) => {
    if (!after) return;
    if ((before ?? "") === after) return;
    rows.push({ field, before: before || "—", after });
  };
  if (s.kind === "relation") {
    const p = s.payload as RelationPayload | null;
    if (p) {
      const [a, b] = p.aId < p.bId ? [p.aId, p.bId] : [p.bId, p.aId];
      const current = await prisma.relation.findUnique({
        where: { personnageAId_personnageBId: { personnageAId: a, personnageBId: b } },
      });
      const aFirst = p.aId < p.bId;
      const beforeLabel = current ? (aFirst ? current.typeRelation : current.typeRelationInverse) : null;
      const beforeInverse = current ? (aFirst ? current.typeRelationInverse : current.typeRelation) : null;
      push("Personnage A", null, p.aNom);
      push("Personnage B", null, p.bNom);
      push(`${p.bNom} pour ${p.aNom}`, beforeLabel, p.label);
      push(`${p.aNom} pour ${p.bNom}`, beforeInverse, p.inverse);
    }
  } else if (s.kind === "lore") {
    const p = s.payload as LorePayload | null;
    if (p) {
      const e = p.loreEventId
        ? await prisma.loreEvent.findUnique({
            where: { id: p.loreEventId },
            select: {
              titre: true,
              resume: true,
              versionId: true,
              clips: true,
              characters: { select: { character: { select: { nom: true } } } },
              groupes: { select: { groupe: { select: { nom: true } } } },
            },
          })
        : null;
      const clipText = (clips: { url: string; titre: string | null }[]) =>
        clips.map((c) => (c.titre ? `${c.titre} : ${c.url}` : c.url)).join("\n");
      push("Titre", e?.titre, s.nom);
      push("Version", e?.versionId, s.versionId);
      push("Résumé", e?.resume, p.resume);
      push("Clips", e ? clipText(parseClipInputs(e.clips)) : null, clipText(p.clips));
      push(
        "Personnages",
        e?.characters.map((c) => c.character.nom).join(", "),
        p.characters.map((c) => c.nom).join(", "),
      );
      push("Groupes", e?.groupes.map((g) => g.groupe.nom).join(", "), p.groupes.map((g) => g.nom).join(", "));
    }
  } else if (s.kind === "sound") {
    const p = s.payload as SoundPayload | null;
    if (p) {
      push(p.autres?.length ? "Personnage principal" : "Personnage", null, c?.nom);
      push("En feat", null, p.autres?.map((x) => x.nom).join(", "));
      push("Titre", null, p.titre);
      push("Artiste", null, p.artiste);
      push("Lien", null, p.url);
    }
  } else if (s.kind === "groupe") {
    const p = s.payload as GroupePayload | null;
    photoUrl = p?.photoUrl ?? null;
    if (p?.groupeId) {
      // Modification d'un groupe existant : avant → après pour chaque champ proposé.
      const g = await prisma.groupe.findUnique({
        where: { id: p.groupeId },
        select: { nom: true, description: true, imageUrl: true, grades: { select: { id: true, note: true } } },
      });
      push("Groupe", null, g?.nom ?? `${s.nom ?? "?"} (supprimé depuis)`);
      if (p.description) {
        const before = p.versionId
          ? (
              await prisma.groupeVersion
                .findUnique({
                  where: { groupeId_versionId: { groupeId: p.groupeId, versionId: p.versionId } },
                  select: { description: true },
                })
                .catch(() => null)
            )?.description
          : splitDescription(g?.description).histoire;
        push(
          p.versionId ? `Description (${p.versionId})` : "Description",
          before ? stripMentions(before) : null,
          stripMentions(p.description),
        );
      }
      groupeImage = g?.imageUrl ?? null;
      if (photoUrl) {
        currentPhotoUrl =
          (await prisma.groupePhoto.findUnique({ where: { groupeId: p.groupeId } }).catch(() => null))
            ?.imageUrl ?? null;
      }
      for (const gn of p.gradeNotes ?? []) {
        const before = g?.grades.find((x) => x.id === gn.gradeId)?.note ?? null;
        rows.push({ field: `Explication « ${gn.nom} »`, before: before || "—", after: gn.note || "(retirée)" });
      }
    } else {
    push("Nom", null, s.nom);
    if (p) {
      push("Type", null, GROUPE_TYPE_META[p.type]?.label ?? p.type);
      push("Description", null, p.description);
    }
    }
  } else {
    push("Nom", c?.nom, s.nom);
    push("Joueur", c?.player?.pseudo, s.joueur);
    push(
      "Version",
      c ? c.versions.map((v) => v.id).join(", ") : null,
      s.version ? `+ ${s.version.id}` : null,
    );
    const autre = s.payload as CharacterPayload | null;
    push(
      "Métier",
      c ? c.groupes.map((g) => g.groupe.nom).join(", ") : null,
      s.groupe ? `+ ${s.groupe}` : null,
    );
    push("Grade du métier", null, s.grade);
    push("Section", null, s.section);
    push("Version du métier", null, s.groupe ? autre?.versionMetier : null);
    push("Groupe", null, autre?.groupeAutre ? `+ ${autre.groupeAutre}` : null);
    push("Grade du groupe", null, autre?.gradeAutre);
    push("Version du groupe", null, autre?.groupeAutre ? autre?.versionAutre : null);
    push("Précision dans le métier", null, autre?.noteMetier);
    push("Précision dans le groupe", null, autre?.noteAutre);
    for (const p of autre?.parcours ?? [])
      push(p.kind === "metier" ? "Parcours : métier" : "Parcours : groupe", null, `+ ${passageText(p)}`);
    if (autre?.parcoursOrdre?.length)
      push("Ordre du parcours", null, autre.parcoursOrdre.map((o) => o.label).join(" → "));
    push("Rôle", c?.role ? ROLE[c.role] : null, s.role ? ROLE[s.role] : null);
    push("État", c ? ETAT[c.etatVie] : null, s.etatVie ? ETAT[s.etatVie] : null);
    push(
      "Lien rediffusion",
      c
        ? parseRediffusions(c.lienReddifs)
            .map((r) => (r.titre ? `${r.titre}: ${r.url}` : r.url))
            .join(", ") || null
        : null,
      s.lienReddif ? `+ ${s.lienReddif}` : null,
    );
    push(
      "Description",
      c?.description ? stripMentions(c.description) : null,
      s.description ? stripMentions(s.description) : null,
    );
  }

  const kindInfo = suggestionKindLabel(s);
  return {
    id: s.id,
    isNew: !s.characterId,
    kindLabel: kindInfo.label,
    kindColor: kindInfo.color,
    characterId: s.characterId,
    title: (s.kind === "character" ? c?.nom : null) ?? s.nom ?? "Sans nom",
    author: author ?? "Utilisateur",
    createdAt: s.createdAt.toISOString(),
    note: s.note,
    messages: s.messages.map((m) => ({
      id: m.id,
      fromAdmin: m.fromAdmin,
      text: m.text,
      createdAt: m.createdAt.toISOString(),
    })),
    imageUrl: s.imageUrl,
    currentImageUrl: c?.imageUrl ?? groupeImage,
    photoUrl,
    currentPhotoUrl,
    rows,
  };
}

export async function loadCreationDetail(id: string) {
  const p = await prisma.creatorPost.findUnique({
    where: { id },
    include: {
      creatorRole: {
        include: { userProfile: { select: { clerkUserId: true } } },
      },
      characters: {
        include: { character: { select: { id: true, nom: true } } },
      },
    },
  });
  if (!p) return null;
  const author = (
    await displayNames([p.creatorRole.userProfile.clerkUserId])
  ).get(p.creatorRole.userProfile.clerkUserId);
  return {
    id: p.id,
    type: p.type,
    imageUrl: p.imageUrl,
    linkUrl: p.linkUrl,
    platform: p.platform,
    caption: p.caption,
    createdAt: p.createdAt.toISOString(),
    author: author ?? "Utilisateur",
    characters: p.characters.map((c) => c.character),
  };
}

export async function loadReportDetail(id: string) {
  const r = await prisma.report.findUnique({ where: { id } });
  if (!r) return null;
  const reporter = r.reporterClerkUserId
    ? (await displayNames([r.reporterClerkUserId])).get(r.reporterClerkUserId)
    : null;

  let target: { label: string; preview: string | null; exists: boolean };
  if (r.targetType === "POST") {
    const post = await prisma.creatorPost.findUnique({
      where: { id: r.targetId },
      include: {
        characters: { include: { character: { select: { nom: true } } } },
      },
    });
    target = post
      ? {
          label:
            post.characters.map((c) => c.character.nom).join(", ") ||
            post.caption ||
            "Création",
          preview: post.imageUrl,
          exists: true,
        }
      : { label: "Création déjà supprimée", preview: null, exists: false };
  } else {
    const profile = await prisma.userProfile.findUnique({
      where: { id: r.targetId },
      select: { pseudo: true },
    });
    target = profile
      ? {
          label: profile.pseudo ?? "Profil sans pseudo",
          preview: null,
          exists: true,
        }
      : { label: "Profil introuvable", preview: null, exists: false };
  }

  return {
    id: r.id,
    targetType: r.targetType as "POST" | "PROFILE",
    targetId: r.targetId,
    reason: r.reason,
    reporter: reporter ?? "Utilisateur",
    createdAt: r.createdAt.toISOString(),
    target,
  };
}

export async function loadLinkRequestDetail(id: string) {
  const r = await prisma.playerLinkRequest.findUnique({
    where: { id },
    include: {
      player: {
        include: {
          userProfile: { select: { clerkUserId: true } },
          _count: { select: { characters: true } },
        },
      },
      userProfile: { select: { clerkUserId: true } },
    },
  });
  if (!r) return null;
  const names = await displayNames([
    r.userProfile.clerkUserId,
    r.player.userProfile?.clerkUserId,
  ]);
  return {
    id: r.id,
    message: r.message,
    createdAt: r.createdAt.toISOString(),
    author: names.get(r.userProfile.clerkUserId) ?? "Utilisateur",
    player: {
      id: r.player.id,
      pseudo: r.player.pseudo,
      characters: r.player._count.characters,
    },
    alreadyLinkedTo: r.player.userProfile
      ? (names.get(r.player.userProfile.clerkUserId) ?? "un autre compte")
      : null,
  };
}
