import "server-only";

import { prisma } from "@/lib/db";
import { notifyUser } from "@/lib/notifications";
import { isDecorKind, type ActiveSiteEvent } from "@/lib/site-event-kinds";
import { unstable_cache } from "next/cache";

export const SITE_EVENTS_TAG = "site-events";

async function loadActiveSiteEvent(): Promise<ActiveSiteEvent | null> {
  const now = new Date();
  try {
    const e = await prisma.siteEvent.findFirst({
      where: { enabled: true, startsAt: { lte: now }, endsAt: { gt: now } },
      orderBy: { startsAt: "desc" },
    });
    if (!e) return null;
    const earnUntil = e.earnUntil ?? e.endsAt;
    return {
      id: e.id,
      name: e.name,
      decor: isDecorKind(e.decor) ? e.decor : "none",
      bannerText: e.bannerText,
      earnable: now < earnUntil && !!(e.rewardKey || e.rewardBadgeId),
    };
  } catch {
    // Table absente (migration pas encore passée) : pas d'événement.
    return null;
  }
}

/** Événement dont la décoration est en cours (le plus récent s'il y en a plusieurs). */
export const getActiveSiteEvent = unstable_cache(loadActiveSiteEvent, ["active-site-event"], {
  revalidate: 300,
  tags: [SITE_EVENTS_TAG],
});

/**
 * Récompenses des événements pour une contribution validée à cette date : attribue
 * directement les badges personnalisés (avec notification) et renvoie les clés des badges
 * du site à ajouter à UserProfile.badges (l'appelant les fusionne et prévient).
 */
export async function awardEventRewards(clerkUserId: string, at: Date): Promise<string[]> {
  try {
    const events = await prisma.siteEvent.findMany({
      where: { enabled: true, startsAt: { lte: at } },
      include: { rewardBadge: true },
    });
    const open = events.filter((e) => at < (e.earnUntil ?? e.endsAt));
    if (!open.length) return [];

    const keys = open.map((e) => e.rewardKey).filter((k): k is string => !!k);

    const badges = open.map((e) => e.rewardBadge).filter((b) => !!b);
    if (badges.length) {
      const profile = await prisma.userProfile.findUnique({
        where: { clerkUserId },
        select: { id: true, customBadges: { select: { badgeId: true } } },
      });
      if (profile) {
        const owned = new Set(profile.customBadges.map((c) => c.badgeId));
        for (const b of badges) {
          if (owned.has(b.id)) continue;
          owned.add(b.id);
          await prisma.customBadgeAssignment.create({ data: { badgeId: b.id, userProfileId: profile.id } });
          await notifyUser(clerkUserId, "custom_badge_earned", `Nouveau badge débloqué : ${b.icon} ${b.label} !`);
        }
      }
    }
    return [...new Set(keys)];
  } catch {
    // Table absente : la contribution est créditée sans récompense d'événement.
    return [];
  }
}
