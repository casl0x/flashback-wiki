import { prisma } from "@/lib/db";
import { countUnread, suggestionThreadTitle, toChatMessage } from "@/lib/conversations/server";
import type { UserChatThread } from "@/lib/conversations/shared";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Fils de discussion du compte connecté, lus par ChatWidget :
 * - sa conversation privée avec l'admin (supprimée quand l'admin la ferme) ;
 * - les questions de la modération sur ses propositions en attente (effacées
 *   dès que la proposition est validée ou refusée).
 */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ threads: [] });

  const threads: UserChatThread[] = [];

  try {
    const c = await prisma.conversation.findFirst({
      where: { userProfile: { clerkUserId: userId } },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (c) {
      threads.push({
        key: "admin",
        kind: "admin",
        title: "Messages",
        messages: c.messages.map(toChatMessage),
        unread: countUnread(c.messages, c.userReadAt, true),
      });
    }
  } catch {
    // Base pas encore migrée : pas de fil admin plutôt qu'une erreur.
  }

  const suggestions = await prisma.suggestion
    .findMany({
      where: { clerkUserId: userId, status: "pending", messages: { some: { fromAdmin: true } } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        kind: true,
        nom: true,
        character: { select: { nom: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    })
    .catch(() => []);

  for (const s of suggestions) {
    threads.push({
      key: `s:${s.id}`,
      kind: "suggestion",
      title: suggestionThreadTitle(s),
      messages: s.messages.map(toChatMessage),
      unread: 0,
    });
  }

  return NextResponse.json({ threads });
}
