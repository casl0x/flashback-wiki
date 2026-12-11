import { prisma } from "@/lib/db";
import { countUnread, toChatMessage } from "@/lib/conversations/server";
import type { UserConversation } from "@/lib/conversations/shared";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Conversation ouverte du compte connecté avec l'équipe (null s'il n'y en a pas,
 * ou si l'équipe l'a fermée : elle est alors supprimée). Lu par ChatWidget.
 */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ conversation: null });

  try {
    const c = await prisma.conversation.findFirst({
      where: { userProfile: { clerkUserId: userId } },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    const conversation: UserConversation | null = c
      ? {
          id: c.id,
          messages: c.messages.map(toChatMessage),
          unread: countUnread(c.messages, c.userReadAt, true),
        }
      : null;
    return NextResponse.json({ conversation });
  } catch {
    // Base pas encore migrée (preview) : pas de chat plutôt qu'une erreur.
    return NextResponse.json({ conversation: null });
  }
}
