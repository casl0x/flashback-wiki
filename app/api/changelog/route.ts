export const dynamic = "force-dynamic";

import { getChangelogPage } from "@/lib/changelog-feed";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

// ?type=site ne renvoie que les mises à jour du site (bouton « Nouveautés »).
// ?scope=wiki&skip=N renvoie l'historique public du wiki, par pages de 50.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  if (params.get("scope") === "wiki") {
    const skip = Math.max(0, Number(params.get("skip")) || 0);
    return NextResponse.json(await getChangelogPage(skip, 50));
  }
  const type = params.get("type");
  const entries = await prisma.changelogEntry.findMany({
    where: type === "site" ? { type: "site" } : undefined,
    orderBy: { createdAt: "desc" },
    take: type === "site" ? 30 : 100,
  });
  return NextResponse.json(entries);
}
