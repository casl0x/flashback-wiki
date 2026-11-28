"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import { notifyUser } from "@/lib/notifications";
import { HEX_COLOR_RE } from "@/lib/profile-banner";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type CustomBadgeInput = {
  label: string;
  description: string;
  icon: string;
  color: string;
};

type Validated =
  | { error: string }
  | { data: { label: string; icon: string; color: string; description: string | null } };

function validate(input: CustomBadgeInput): Validated {
  const label = input.label.trim();
  const icon = input.icon.trim();
  if (!label) return { error: "Le nom du badge est requis." };
  if (label.length > 30) return { error: "Nom : 30 caractères maximum." };
  if (!icon || [...icon].length > 4) return { error: "Icône : un emoji (4 caractères maximum)." };
  if (!HEX_COLOR_RE.test(input.color)) return { error: "Couleur invalide." };
  const description = clean(input.description);
  if (description && description.length > 120) return { error: "Description : 120 caractères maximum." };
  return { data: { label, icon, color: input.color, description } };
}

export async function saveCustomBadge(id: string | null, input: CustomBadgeInput): Promise<ActionResult> {
  try {
    await requireAdmin("badges");
    const v = validate(input);
    if ("error" in v) return { ok: false, error: v.error };
    if (id) await prisma.customBadge.update({ where: { id }, data: v.data });
    else await prisma.customBadge.create({ data: v.data });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Supprime le badge et le retire à tous ceux qui l'ont (cascade). */
export async function deleteCustomBadge(id: string): Promise<ActionResult> {
  try {
    await requireAdmin("badges");
    await prisma.customBadge.delete({ where: { id } });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Attribue le badge à un compte (créé au besoin) et le prévient par notification. */
export async function assignCustomBadge(badgeId: string, clerkUserId: string): Promise<ActionResult> {
  try {
    await requireAdmin("badges");
    const badge = await prisma.customBadge.findUnique({ where: { id: badgeId } });
    if (!badge) return { ok: false, error: "Badge introuvable." };

    const profile = await prisma.userProfile.upsert({
      where: { clerkUserId },
      create: { clerkUserId },
      update: {},
      select: { id: true },
    });
    const existing = await prisma.customBadgeAssignment.findUnique({
      where: { badgeId_userProfileId: { badgeId, userProfileId: profile.id } },
    });
    if (existing) return { ok: false, error: "Cet utilisateur a déjà ce badge." };

    await prisma.customBadgeAssignment.create({ data: { badgeId, userProfileId: profile.id } });
    await notifyUser(clerkUserId, "custom_badge_earned", `Nouveau badge débloqué : ${badge.icon} ${badge.label} !`);
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

export async function unassignCustomBadge(badgeId: string, userProfileId: string): Promise<ActionResult> {
  try {
    await requireAdmin("badges");
    await prisma.customBadgeAssignment.delete({
      where: { badgeId_userProfileId: { badgeId, userProfileId } },
    });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
