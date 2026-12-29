import { visibleCharacter } from "@/lib/hidden-characters";
import { prisma } from "@/lib/db";
import { suggestionKindLabel, type CharacterPayload } from "@/lib/suggestion-kinds";
import { summarizeSuggestion } from "@/lib/suggestion-summary";
import { loadCustomBadges } from "@/lib/custom-badges";
import { loadFavoriteItems } from "@/lib/favorite-items";
import { versionRank } from "@/lib/version-rank";
import { etatAffiche } from "@/lib/etat-vie";
import { getCurrentVersionId } from "@/lib/current-version";
import { auth, clerkClient } from "@clerk/nextjs/server";
import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

const normalizeReseaux = (value: Prisma.JsonValue): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== "",
    ),
  );
};

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json(null, { status: 401 });

  const client = await clerkClient();
  const user = await client.users.getUser(userId);

  const [profile, suggestions, suggestionStats, pointEntries] = await Promise.all([
    prisma.userProfile.findUnique({
      where: { clerkUserId: userId },
      include: {
        player: {
          select: {
            id: true,
            pseudo: true,
            chaines: true,
            reseaux: true,
            imageUrl: true,
          },
        },
        playerLinkRequests: {
          where: { status: "pending" },
          include: { player: { select: { pseudo: true } } },
        },
        socialLinks: true,
        creatorRoles: {
          include: {
            posts: {
              orderBy: { createdAt: "desc" },
              include: {
                characters: {
                  include: { character: { select: { id: true, nom: true } } },
                },
              },
            },
          },
        },
      },
    }),
    prisma.suggestion.findMany({
      where: { clerkUserId: userId },
      orderBy: { createdAt: "desc" },
      include: {
        character: {
          select: {
            nom: true,
            role: true,
            etatVie: true,
            description: true,
            player: { select: { pseudo: true } },
          },
        },
        messages: { orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.suggestion.groupBy({
      by: ["status"],
      where: { clerkUserId: userId },
      _count: true,
    }),
    prisma.pointEntry.findMany({
      where: { userProfile: { clerkUserId: userId } },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { character: { select: { nom: true } } },
    }),
  ]);

  const stats = {
    pending: suggestionStats.find((s) => s.status === "pending")?._count ?? 0,
    accepted: suggestionStats.find((s) => s.status === "accepted")?._count ?? 0,
    rejected: suggestionStats.find((s) => s.status === "rejected")?._count ?? 0,
  };

  // Propositions déjà prises en charge par un modérateur (pour la frise de suivi).
  const claimed = new Set(
    (
      await prisma.moderationClaim.findMany({
        where: { tab: "propositions", itemId: { in: suggestions.map((x) => x.id) } },
        select: { itemId: true },
      })
    ).map((c) => c.itemId),
  );

  const customBadges = profile ? await loadCustomBadges(profile.id) : [];
  const favorites = profile ? await loadFavoriteItems(profile.id) : [];

  const playerCharacters = profile?.playerId
    ? await prisma.character.findMany({
        where: { playerId: profile.playerId, ...visibleCharacter },
        orderBy: { nom: "asc" },
        select: {
          id: true,
          nom: true,
          imageUrl: true,
          etatVie: true,
          versions: { select: { id: true, color: true } },
        },
      })
    : [];
  const currentVersionId = playerCharacters.length ? await getCurrentVersionId() : null;

  return NextResponse.json({
    // Pseudo affiché : celui du profil wiki, sinon le nom Clerk.
    pseudo: profile?.pseudo ?? user.username ?? user.firstName ?? "Anonyme",
    // Pseudo du wiki, qui sert d'adresse au profil public.
    profilePseudo: profile?.pseudo ?? null,
    bio: profile?.bio ?? null,
    bannerColor: profile?.bannerColor ?? null,
    avatarFrame: profile?.avatarFrame ?? null,
    profileTitle: profile?.profileTitle ?? null,
    featuredBadges: profile?.featuredBadges ?? [],
    cardStyle: profile?.cardStyle ?? null,
    socialLinks:
      profile?.socialLinks.map((l) => ({ platform: l.platform, url: l.url })) ??
      [],
    profilePublic: profile?.profilePublic ?? true,
    showStats: profile?.showStats ?? true,
    showFavorites: profile?.showFavorites ?? false,
    favorites,
    avatarUrl: user.imageUrl,
    provider: user.externalAccounts[0]?.provider ?? null,
    discordLinked: user.externalAccounts.some(
      (a) => a.provider === "discord" || a.provider === "oauth_discord",
    ),
    points: profile?.totalPoints ?? 0,
    badges: profile?.badges ?? [],
    customBadges,
    stats,
    playerId: profile?.playerId ?? null,
    player: profile?.player
      ? {
          id: profile.player.id,
          pseudo: profile.player.pseudo,
          chaines: profile.player.chaines,
          reseaux: normalizeReseaux(profile.player.reseaux),
          imageUrl: profile.player.imageUrl,
        }
      : null,
    pendingLinkRequest: profile?.playerLinkRequests[0]
      ? { playerPseudo: profile.playerLinkRequests[0].player.pseudo }
      : null,
    playerCharacters: playerCharacters.map((c) => ({
      id: c.id,
      nom: c.nom,
      imageUrl: c.imageUrl,
      etatVie: c.etatVie,
      etat: etatAffiche(c.etatVie, c.versions.map((v) => v.id), currentVersionId),
      version:
        [...c.versions]
          .sort((a, b) => versionRank(a.id) - versionRank(b.id))
          .at(-1) ?? null,
    })),
    suggestions: suggestions.map((s) => ({
      id: s.id,
      nom: (s.kind === "character" ? s.character?.nom : null) ?? s.nom ?? "Personnage",
      kindLabel: suggestionKindLabel(s).label,
      kindColor: suggestionKindLabel(s).color,
      createdAt: s.createdAt,
      reviewedAt: s.reviewedAt,
      kind: s.kind,
      characterId: s.characterId,
      claimed: claimed.has(s.id),
      lines: summarizeSuggestion(s, s.character),
      // Données pour reprendre la proposition (fiche ou nouveau perso) dans le formulaire.
      draft:
        s.kind === "character"
          ? {
              nom: s.nom,
              groupe: s.groupe,
              grade: s.grade,
              section: s.section,
              description: s.description,
              role: s.role,
              etatVie: s.etatVie,
              joueur: s.joueur,
              versionId: s.versionId,
              lienReddif: s.lienReddif,
              imageUrl: s.imageUrl,
              note: s.note,
              groupeAutre: (s.payload as { groupeAutre?: string } | null)?.groupeAutre ?? null,
              gradeAutre: (s.payload as { gradeAutre?: string } | null)?.gradeAutre ?? null,
              versionMetier: (s.payload as CharacterPayload | null)?.versionMetier ?? null,
              versionAutre: (s.payload as CharacterPayload | null)?.versionAutre ?? null,
              parcours: (s.payload as CharacterPayload | null)?.parcours ?? null,
            }
          : null,
      status: s.status,
      rejectReason: s.rejectReason,
      moderatorMessage: s.moderatorMessage,
      messages: s.messages.map((m) => ({
        id: m.id,
        fromAdmin: m.fromAdmin,
        text: m.text,
        createdAt: m.createdAt,
      })),
    })),
    pointEntries: pointEntries.map((e) => ({
      id: e.id,
      points: e.points,
      reason: e.reason,
      characterName: e.character?.nom ?? null,
      createdAt: e.createdAt,
    })),
    creatorRoles:
      profile?.creatorRoles.map((r) => ({
        type: r.type,
        posts: r.posts.map((p) => ({
          id: p.id,
          status: p.status,
          imageUrl: p.imageUrl,
          linkUrl: p.linkUrl,
          platform: p.platform,
          caption: p.caption,
          createdAt: p.createdAt,
          characters: p.characters.map((c) => c.character),
        })),
      })) ?? [],
  });
}
