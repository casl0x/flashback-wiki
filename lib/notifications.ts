import { BADGES_CONFIG } from "@/app/_composents/user/badges";
import { prisma } from "@/lib/db";
import { announceNewContributor } from "@/lib/discord-announce";

export async function notifyUser(
  clerkUserId: string,
  type: string,
  message: string,
) {
  const profile = await prisma.userProfile.upsert({
    where: { clerkUserId },
    create: { clerkUserId },
    update: {},
  });

  await prisma.notification.create({
    data: { userProfileId: profile.id, type, message },
  });
}

export async function notifyBadgesEarned(
  clerkUserId: string,
  badgeKeys: string[],
) {
  for (const key of badgeKeys) {
    const cfg = BADGES_CONFIG.find((b) => b.key === key);
    if (!cfg) continue;
    await notifyUser(
      clerkUserId,
      "badge_earned",
      `Nouveau badge débloqué : ${cfg.icon} ${cfg.label} !`,
    );
  }
  // Badge contributeur tout juste débloqué : annonce dans #nouveaux-contributeurs.
  await announceNewContributor(clerkUserId, badgeKeys);
}
