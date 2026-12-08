"use server";
import { requireAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import { parseAnnouncement, validateAnnouncement } from "@/lib/announcements";
import { notifyUser } from "@/lib/notifications";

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

/** Envoie un message privé (notification) à un ou plusieurs membres. Renvoie le nombre d'envois. */
export async function sendAdminMessage(message: string, clerkUserIds: string[]): Promise<number> {
  await requireAdmin("announcements");
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Le message ne peut pas être vide.");
  if (trimmed.length > 1500) throw new Error("Message : 1500 caractères maximum.");
  const ids = [...new Set(clerkUserIds.filter((id) => typeof id === "string" && id))];
  if (ids.length === 0) throw new Error("Choisis au moins un destinataire.");
  if (ids.length > MAX_RECIPIENTS) throw new Error(`${MAX_RECIPIENTS} destinataires maximum.`);
  for (const id of ids) await notifyUser(id, "admin_message", trimmed);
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
