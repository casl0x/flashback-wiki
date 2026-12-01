import { isAdminUser } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Recherche de membres par pseudo du wiki (table UserProfile), pour cibler un
 * message privé ou attribuer un badge. Insensible à la casse et aux fragments :
 * « as » trouve « Rashad ». Les pseudos qui commencent par la recherche passent d'abord.
 */
export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!(await isAdminUser(userId, "announcements"))) return NextResponse.json(null, { status: 403 });

  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json([]);

  const profiles = await prisma.userProfile.findMany({
    where: { pseudo: { contains: q, mode: "insensitive" } },
    select: { clerkUserId: true, pseudo: true },
    orderBy: { pseudo: "asc" },
    take: 40,
  });

  const lower = q.toLowerCase();
  const results = profiles
    .filter((p): p is { clerkUserId: string; pseudo: string } => !!p.pseudo)
    .sort(
      (a, b) =>
        Number(b.pseudo.toLowerCase().startsWith(lower)) - Number(a.pseudo.toLowerCase().startsWith(lower)),
    )
    .slice(0, 10)
    .map((p) => ({ clerkUserId: p.clerkUserId, username: p.pseudo, avatarUrl: null }));

  return NextResponse.json(results);
}
