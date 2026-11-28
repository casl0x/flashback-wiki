import { prisma } from "@/lib/db";

export type CustomBadgeView = {
  id: string;
  label: string;
  description: string | null;
  icon: string;
  color: string;
};

/** Badges personnalisés d'un profil, dans l'ordre d'attribution. */
export async function loadCustomBadges(userProfileId: string): Promise<CustomBadgeView[]> {
  const rows = await prisma.customBadgeAssignment.findMany({
    where: { userProfileId },
    orderBy: { createdAt: "asc" },
    select: { badge: { select: { id: true, label: true, description: true, icon: true, color: true } } },
  });
  return rows.map((r) => r.badge);
}
