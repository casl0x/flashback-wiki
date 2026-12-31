import { PageHeader } from "@/app/_composents/admin/ui";
import { BADGES_CONFIG } from "@/app/_composents/user/badges";
import { prisma } from "@/lib/db";
import { EVENT_SITE_BADGES } from "@/lib/site-event-kinds";
import EventsManager from "./EventsManager";

export const dynamic = "force-dynamic";

export default async function AdminEvents() {
  const [events, customBadges] = await Promise.all([
    prisma.siteEvent.findMany({ orderBy: { startsAt: "desc" } }),
    prisma.customBadge.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, label: true, icon: true } }),
  ]);

  const now = new Date();
  // Celui qui s'affiche sur le site : le plus récent activé et en cours.
  const live = events.find((e) => e.enabled && e.startsAt <= now && e.endsAt > now)?.id ?? null;
  const statusOf = (e: (typeof events)[number]) =>
    e.id === live
      ? "live"
      : e.endsAt <= now
        ? "past"
        : e.startsAt > now
          ? "upcoming"
          : "hidden";

  const siteBadges = EVENT_SITE_BADGES.flatMap((k) =>
    BADGES_CONFIG.filter((b) => b.key === k).map((b) => ({ value: `site:${b.key}`, label: `${b.icon} ${b.label}` })),
  );

  return (
    <>
      <PageHeader
        title="Événements & déco"
        meta="Décoration de tout le site, bandeau sous le menu et badge gagné par une contribution validée pendant la période. Un seul événement s'affiche à la fois : le plus récent en cours."
      />
      <EventsManager
        events={events.map((e) => ({
          id: e.id,
          name: e.name,
          decor: e.decor,
          startsAt: e.startsAt.toISOString(),
          endsAt: e.endsAt.toISOString(),
          earnUntil: e.earnUntil?.toISOString() ?? null,
          bannerText: e.bannerText ?? "",
          enabled: e.enabled,
          status: statusOf(e),
          reward: e.rewardKey ? `site:${e.rewardKey}` : e.rewardBadgeId ? `custom:${e.rewardBadgeId}` : "",
        }))}
        rewards={[
          ...siteBadges,
          ...customBadges.map((b) => ({ value: `custom:${b.id}`, label: `${b.icon} ${b.label} (personnalisé)` })),
        ]}
      />
    </>
  );
}
