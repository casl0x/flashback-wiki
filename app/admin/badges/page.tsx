import { PageHeader } from "@/app/_composents/admin/ui";
import { displayNames } from "@/lib/admin/moderation";
import { prisma } from "@/lib/db";
import BadgesManager from "./BadgesManager";

export const dynamic = "force-dynamic";

export default async function AdminBadges() {
  const badges = await prisma.customBadge.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      members: {
        orderBy: { createdAt: "asc" },
        include: { userProfile: { select: { id: true, clerkUserId: true } } },
      },
    },
  });
  const names = await displayNames(badges.flatMap((b) => b.members.map((m) => m.userProfile.clerkUserId)));

  return (
    <>
      <PageHeader
        title="Badges"
        meta="Badges personnalisés : tu les écris ici et tu les attribues à la main. L’utilisateur est prévenu par notification."
      />
      <BadgesManager
        badges={badges.map((b) => ({
          id: b.id,
          label: b.label,
          description: b.description,
          icon: b.icon,
          color: b.color,
          members: b.members.map((m) => ({
            userProfileId: m.userProfile.id,
            name: names.get(m.userProfile.clerkUserId) ?? "Utilisateur",
          })),
        }))}
      />
    </>
  );
}
