import { visibleCharacter } from "@/lib/hidden-characters";
import { prisma } from "@/lib/db";
import { getTiktokPreview } from "@/lib/tiktok-oembed";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { CreatorType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const typeParam = req.nextUrl.searchParams.get("type");
  const type =
    typeParam === "ARTISTE" || typeParam === "EDITEUR" || typeParam === "BESTOF"
      ? (typeParam as CreatorType)
      : undefined;

  const { userId } = await auth();

  // Une publication est visible dès qu'elle existe : seul le profil créateur
  // (le rôle) est validé par un admin, pas chaque publication individuellement.
  const posts = await prisma.creatorPost.findMany({
    where: {
      creatorRole: { status: "approved" },
      ...(type ? { type } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      creatorRole: { include: { userProfile: true } },
      characters: {
        where: { character: visibleCharacter },
        include: { character: { select: { id: true, nom: true } } },
      },
      _count: { select: { likes: true } },
    },
  });

  const likedPostIds = userId
    ? new Set(
        (
          await prisma.creatorPostLike.findMany({
            where: {
              clerkUserId: userId,
              creatorPostId: { in: posts.map((p) => p.id) },
            },
            select: { creatorPostId: true },
          })
        ).map((l) => l.creatorPostId),
      )
    : new Set<string>();

  const client = await clerkClient();
  const clerkIds = [
    ...new Set(posts.map((p) => p.creatorRole.userProfile.clerkUserId)),
  ];
  const users = await Promise.all(
    clerkIds.map((id) => client.users.getUser(id)),
  );
  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  const previews = await Promise.all(
    posts.map((p) => (p.type === "ARTISTE" ? null : getTiktokPreview(p.linkUrl))),
  );

  return NextResponse.json(
    posts.map((p, i) => {
      const clerkUser = userMap[p.creatorRole.userProfile.clerkUserId];
      return {
        id: p.id,
        type: p.type,
        imageUrl: p.imageUrl,
        linkUrl: p.linkUrl,
        platform: p.platform,
        caption: p.caption,
        thumbnailUrl: previews[i]?.thumbnailUrl ?? null,
        vertical: previews[i]?.vertical ?? null,
        createdAt: p.createdAt,
        likeCount: p._count.likes,
        likedByMe: likedPostIds.has(p.id),
        characters: p.characters.map((c) => c.character),
        creator: {
          pseudo:
            p.creatorRole.userProfile.pseudo ??
            clerkUser?.username ??
            "Anonyme",
          avatarUrl: clerkUser?.imageUrl ?? null,
          // Lien vers le profil public, absent si le membre l'a masqué.
          profilePseudo: p.creatorRole.userProfile.profilePublic
            ? p.creatorRole.userProfile.pseudo
            : null,
          clerkUserId: p.creatorRole.userProfile.clerkUserId,
        },
      };
    }),
  );
}
