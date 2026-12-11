"use server";
import { requireAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import { parseAnnouncement, validateAnnouncement } from "@/lib/announcements";
import { postAdminMessage, summarize, toChatMessage } from "@/lib/conversations/server";
import {
  cleanChatText,
  type AdminConversation,
  type AdminConversationSummary,
} from "@/lib/conversations/shared";

/** Publie une annonce pour tout le monde (JSON structuré, voir lib/announcements.ts), revalidée ici. */
export async function createAnnouncement(message: string) {
  await requireAdmin("announcements");
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Le message ne peut pas être vide.");
  const problem = validateAnnouncement(parseAnnouncement(trimmed));
  if (problem) throw new Error(problem);
  await prisma.announcement.create({ data: { message: trimmed } });
}

const MAX_RECIPIENTS = 50;

/**
 * Envoie un message privé à un ou plusieurs membres : il ouvre (ou complète) une conversation
 * à laquelle chacun peut répondre, et arrive aussi en notification. Renvoie le nombre d'envois.
 */
export async function sendAdminMessage(message: string, clerkUserIds: string[]): Promise<number> {
  const adminId = await requireAdmin("announcements");
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Le message ne peut pas être vide.");
  if (trimmed.length > 1500) throw new Error("Message : 1500 caractères maximum.");
  const ids = [...new Set(clerkUserIds.filter((id) => typeof id === "string" && id))];
  if (ids.length === 0) throw new Error("Choisis au moins un destinataire.");
  if (ids.length > MAX_RECIPIENTS) throw new Error(`${MAX_RECIPIENTS} destinataires maximum.`);
  for (const id of ids) await postAdminMessage(id, adminId, trimmed);
  return ids.length;
}

/**
 * Modifie une annonce publique. Avec `resend`, elle repasse comme « nouvelle » :
 * tous ceux qui l'avaient déjà vue la revoient.
 */
export async function updateAnnouncement(id: string, message: string, resend: boolean) {
  await requireAdmin("announcements");
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Le message ne peut pas être vide.");
  const problem = validateAnnouncement(parseAnnouncement(trimmed));
  if (problem) throw new Error(problem);
  await prisma.announcement.update({
    where: { id },
    data: { message: trimmed, ...(resend ? { createdAt: new Date() } : {}) },
  });
}

export async function toggleAnnouncementActive(id: string, active: boolean) {
  await requireAdmin("announcements");
  await prisma.announcement.update({ where: { id }, data: { active } });
}

export async function deleteAnnouncement(id: string) {
  await requireAdmin("announcements");
  await prisma.announcement.delete({ where: { id } });
}

// ── Conversations privées (réponses des membres) ─────────────────────────────

const conversationInclude = {
  userProfile: { select: { clerkUserId: true, pseudo: true } },
  messages: { orderBy: { createdAt: "asc" as const } },
};

/** Conversations ouvertes, la plus récente d'abord. */
export async function listConversations(): Promise<AdminConversationSummary[]> {
  await requireAdmin("announcements");
  const rows = await prisma.conversation.findMany({
    orderBy: { lastMessageAt: "desc" },
    include: conversationInclude,
  });
  return rows.map(summarize);
}

/** Fil complet d'une conversation (null si elle a été fermée) ; le marque comme lu par l'équipe. */
export async function getConversation(id: string): Promise<AdminConversation | null> {
  await requireAdmin("announcements");
  const c = await prisma.conversation.findUnique({ where: { id }, include: conversationInclude });
  if (!c) return null;
  if (summarize(c).unread > 0) {
    await prisma.conversation.update({ where: { id }, data: { adminReadAt: new Date() } });
  }
  return { ...summarize(c), unread: 0, messages: c.messages.map(toChatMessage) };
}

/** Réponse de l'équipe dans une conversation ouverte. */
export async function replyToConversation(id: string, text: string) {
  const adminId = await requireAdmin("announcements");
  const clean = cleanChatText(text);
  const c = await prisma.conversation.findUnique({
    where: { id },
    select: { userProfile: { select: { clerkUserId: true } } },
  });
  if (!c) throw new Error("Cette conversation a déjà été fermée.");
  await postAdminMessage(c.userProfile.clerkUserId, adminId, clean);
}

/** Ferme une conversation : elle est supprimée définitivement, messages compris. */
export async function closeConversation(id: string) {
  await requireAdmin("announcements");
  await prisma.conversation.deleteMany({ where: { id } });
}
