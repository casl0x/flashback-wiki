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
  if (!c) throw new Error("Cette conversation a été fermée.");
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

/**
 * Réponse de l'auteur dans le chat d'une proposition en attente, une fois que la
 * modération lui a écrit (plusieurs réponses possibles, comme un chat).
 */
export async function replyToSuggestionChat(suggestionId: string, text: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Non authentifié");
  const clean = cleanChatText(text);
  const s = await prisma.suggestion.findUnique({
    where: { id: suggestionId },
    select: {
      clerkUserId: true,
      status: true,
      messages: { where: { fromAdmin: true }, take: 1, select: { id: true } },
    },
  });
  if (!s || s.clerkUserId !== userId) throw new Error("Proposition introuvable.");
  if (s.status !== "pending") throw new Error("Cette proposition a déjà été traitée.");
  if (s.messages.length === 0) throw new Error("Aucune question de la modération.");
  await prisma.suggestionMessage.create({ data: { suggestionId, fromAdmin: false, text: clean } });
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
