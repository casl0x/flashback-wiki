"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { MOD_TABS } from "@/lib/admin/moderation";
import { prisma } from "@/lib/db";
import { clerkName, profilePseudoOf } from "@/lib/display-name";
import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { failure, type ActionResult } from "./shared";

const validTab = (tab: string) => MOD_TABS.some((t) => t.key === tab);

/** « Je m'en occupe » : prend l'élément s'il est libre (un élément pris par un autre reste à lui). */
export async function claimModerationItem(tab: string, itemId: string): Promise<ActionResult> {
  try {
    const userId = await requireAdmin("moderation");
    if (!validTab(tab)) return { ok: false, error: "Onglet inconnu." };
    const existing = await prisma.moderationClaim.findUnique({ where: { tab_itemId: { tab, itemId } } });
    if (existing) {
      if (existing.adminUserId === userId) return { ok: true };
      return { ok: false, error: `${existing.adminName} s’occupe déjà de cet élément.` };
    }
    const user = await currentUser();
    const name = (await profilePseudoOf(userId)) ?? (user && clerkName(user)) ?? "Admin";
    await prisma.moderationClaim.create({ data: { tab, itemId, adminUserId: userId, adminName: name } });
    revalidatePath("/admin/moderation");
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Remet l'élément « pas encore pris » : seul l'admin qui l'a pris peut le libérer. */
export async function releaseModerationItem(tab: string, itemId: string): Promise<ActionResult> {
  try {
    const userId = await requireAdmin("moderation");
    if (!validTab(tab)) return { ok: false, error: "Onglet inconnu." };
    await prisma.moderationClaim.deleteMany({ where: { tab, itemId, adminUserId: userId } });
    revalidatePath("/admin/moderation");
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
