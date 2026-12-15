import { getAdminLevel } from "@/lib/admin/auth";
import { canAccess } from "@/lib/admin/permissions";
import { prisma } from "@/lib/db";
import { countUnread, suggestionThreadTitle, toChatMessage } from "@/lib/conversations/server";
import type { UserChatThread } from "@/lib/conversations/shared";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Fils de la bulle admin, selon les droits :
 * - conversations privées avec les membres (section Annonces : admins complets) ;
 * - propositions en attente que cet admin a prises et où la modération a écrit
 *   à l'auteur (section Propositions : admins et éditeurs).
 */
export async function GET() {
  const { userId } = await auth();
  const level = await getAdminLevel(userId);
  if (!level) return NextResponse.json({ threads: [] }, { status: 403 });

  const threads: UserChatThread[] = [];

  if (canAccess(level, "announcements")) {
    const rows = await prisma.conversation
      .findMany({
        orderBy: { lastMessageAt: "desc" },
        include: {
          userProfile: { select: { pseudo: true } },
          messages: { orderBy: { createdAt: "asc" } },
        },
      })
      .catch(() => []);
    for (const c of rows) {
      threads.push({
        key: `c:${c.id}`,
        kind: "admin",
        title: c.userProfile.pseudo ?? "Membre sans pseudo",
        subtitle: "Message privé",
        messages: c.messages.map(toChatMessage),
        unread: countUnread(c.messages, c.adminReadAt, false),
        href: `/admin/announcements?tab=conversations&c=${c.id}`,
        canClose: true,
      });
    }
  }

  if (canAccess(level, "moderation")) {
    // Seules les propositions que cet admin a prises : la discussion appartient à celui qui s'en occupe.
    const mine = await prisma.moderationClaim.findMany({
      where: { tab: "propositions", adminUserId: userId! },
      select: { itemId: true },
    });
    const rows = await prisma.suggestion.findMany({
      where: { id: { in: mine.map((c) => c.itemId) }, status: "pending", messages: { some: {} } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        kind: true,
        nom: true,
        clerkUserId: true,
        character: { select: { nom: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    const ids = [...new Set(rows.map((r) => r.clerkUserId).filter((x): x is string => !!x))];
    const pseudos = new Map(
      (
        await prisma.userProfile.findMany({
          where: { clerkUserId: { in: ids } },
          select: { clerkUserId: true, pseudo: true },
        })
      ).map((p) => [p.clerkUserId, p.pseudo]),
    );
    for (const s of rows) {
      threads.push({
        key: `s:${s.id}`,
        kind: "suggestion",
        title: suggestionThreadTitle(s),
        subtitle: (s.clerkUserId && pseudos.get(s.clerkUserId)) || "Proposition",
        messages: s.messages.map(toChatMessage),
        unread: 0,
        href: `/admin/moderation?tab=propositions&id=${s.id}`,
      });
    }
  }

  // Le fil le plus récemment actif d'abord.
  const lastAt = (t: UserChatThread) => t.messages.at(-1)?.createdAt ?? "";
  threads.sort((a, b) => lastAt(b).localeCompare(lastAt(a)));

  return NextResponse.json({ threads });
}
