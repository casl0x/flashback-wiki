"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { MOD_TABS } from "@/lib/admin/moderation";
import { prisma } from "@/lib/db";
import { clerkName, profilePseudoOf } from "@/lib/display-name";
import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { failure, type ActionResult } from "./shared";

const validTab = (tab: string) => MOD_TABS.some((t) => t.key === tab);

/** « Je m'en occupe » : prend l'élément (ou le reprend à quelqu'un d'autre). */
export async function claimModerationItem(tab: string, itemId: string): Promise<ActionResult> {
  try {
    const userId = await requireAdmin("moderation");
    if (!validTab(tab)) return { ok: false, error: "Onglet inconnu." };
    const user = await currentUser();
    const name = (await profilePseudoOf(userId)) ?? (user && clerkName(user)) ?? "Admin";
    await prisma.moderationClaim.upsert({
      where: { tab_itemId: { tab, itemId } },
      create: { tab, itemId, adminUserId: userId, adminName: name },
      update: { adminUserId: userId, adminName: name, createdAt: new Date() },
    });
    revalidatePath("/admin/moderation");
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Remet l'élément « pas encore pris ». */
export async function releaseModerationItem(tab: string, itemId: string): Promise<ActionResult> {
  try {
    await requireAdmin("moderation");
    if (!validTab(tab)) return { ok: false, error: "Onglet inconnu." };
    await prisma.moderationClaim.deleteMany({ where: { tab, itemId } });
    revalidatePath("/admin/moderation");
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
