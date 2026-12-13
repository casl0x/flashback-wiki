import "server-only";

import { prisma } from "@/lib/db";
import { notifyUser } from "@/lib/notifications";
import type { AdminConversationSummary, ChatMessage } from "./shared";

type Msg = { id: string; fromAdmin: boolean; text: string; createdAt: Date };

export const toChatMessage = (m: Msg): ChatMessage => ({
  id: m.id,
  fromAdmin: m.fromAdmin,
  text: m.text,
  createdAt: m.createdAt.toISOString(),
});

/** Messages de l'autre côté écrits après la dernière lecture. */
export function countUnread(messages: Msg[], readAt: Date | null, fromAdmin: boolean) {
  return messages.filter((m) => m.fromAdmin === fromAdmin && (!readAt || m.createdAt > readAt)).length;
}

/**
 * Message de l'équipe à un membre : l'ajoute à sa conversation ouverte, ou en ouvre
 * une. Le membre reçoit aussi une notification (cloche + toast) qui ouvre le chat.
 */
export async function postAdminMessage(clerkUserId: string, adminClerkId: string, text: string) {
  const profile = await prisma.userProfile.upsert({
    where: { clerkUserId },
    create: { clerkUserId },
    update: {},
    select: { id: true },
  });
  const now = new Date();
  await prisma.conversation.upsert({
    where: { userProfileId: profile.id },
    create: {
      userProfileId: profile.id,
      adminReadAt: now,
      lastMessageAt: now,
      messages: { create: { fromAdmin: true, authorClerkId: adminClerkId, text, createdAt: now } },
    },
    update: {
      adminReadAt: now,
      lastMessageAt: now,
      messages: { create: { fromAdmin: true, authorClerkId: adminClerkId, text, createdAt: now } },
    },
  });
  await notifyUser(clerkUserId, "admin_message", text);
}

export function summarize(c: {
  id: string;
  adminReadAt: Date | null;
  lastMessageAt: Date;
  userProfile: { clerkUserId: string; pseudo: string | null };
  messages: Msg[];
}): AdminConversationSummary {
  const last = c.messages[c.messages.length - 1];
  return {
    id: c.id,
    clerkUserId: c.userProfile.clerkUserId,
    pseudo: c.userProfile.pseudo,
    lastMessageAt: c.lastMessageAt.toISOString(),
    lastText: last?.text ?? "",
    lastFromAdmin: last?.fromAdmin ?? true,
    unread: countUnread(c.messages, c.adminReadAt, false),
  };
}

const SUGGESTION_KIND_LABEL: Record<string, string> = {
  character: "Fiche",
  relation: "Relation",
  sound: "Musique",
  groupe: "Organisation",
};

/** Titre d'un fil de proposition dans le chat : « Fiche · Nom du perso ». */
export function suggestionThreadTitle(s: { kind: string; nom: string | null; character: { nom: string } | null }) {
  const name = s.kind === "character" ? (s.character?.nom ?? s.nom) : s.nom;
  return `${SUGGESTION_KIND_LABEL[s.kind] ?? "Proposition"}${name ? ` · ${name}` : ""}`;
}
