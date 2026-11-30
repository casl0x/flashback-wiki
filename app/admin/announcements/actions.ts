"use server";
import { requireAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import { parseAnnouncement, validateAnnouncement } from "@/lib/announcements";
import { notifyUser } from "@/lib/notifications";

export async function createAnnouncement(
  message: string,
  targetClerkUserId?: string,
) {
  await requireAdmin("announcements");
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Le message ne peut pas être vide.");

  if (targetClerkUserId) {
    await notifyUser(targetClerkUserId, "admin_message", trimmed);
    return;
  }

  // Annonce publique : JSON structuré (voir lib/announcements.ts), revalidé ici.
  const problem = validateAnnouncement(parseAnnouncement(trimmed));
  if (problem) throw new Error(problem);
  await prisma.announcement.create({ data: { message: trimmed } });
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
