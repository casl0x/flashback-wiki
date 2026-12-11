"use server";

import { prisma } from "@/lib/db";
import { cleanChatText } from "@/lib/conversations/shared";
import { auth } from "@clerk/nextjs/server";

async function ownConversation() {
  const { userId } = await auth();
  if (!userId) throw new Error("Non authentifié");
  const c = await prisma.conversation.findFirst({
    where: { userProfile: { clerkUserId: userId } },
    select: { id: true },
  });
  if (!c) throw new Error("Cette conversation a été fermée par l'équipe.");
  return c.id;
}

/** Réponse du membre dans sa conversation avec l'équipe (seulement si elle est encore ouverte). */
export async function replyToTeam(text: string) {
  const clean = cleanChatText(text);
  const id = await ownConversation();
  const now = new Date();
  await prisma.conversation.update({
    where: { id },
    data: {
      lastMessageAt: now,
      userReadAt: now,
      messages: { create: { fromAdmin: false, text: clean, createdAt: now } },
    },
  });
}

/** Le membre a lu les messages de l'équipe. */
export async function markConversationRead() {
  const { userId } = await auth();
  if (!userId) return;
  await prisma.conversation.updateMany({
    where: { userProfile: { clerkUserId: userId } },
    data: { userReadAt: new Date() },
  });
}
