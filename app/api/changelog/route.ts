export const dynamic = "force-dynamic";

import { getChangelogPage, type ChangelogKind } from "@/lib/changelog-feed";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

// ?type=site ne renvoie que les mises à jour du site (bouton « Nouveautés »).
// ?scope=feed&kind=all|site|wiki&skip=N renvoie le fil public, par pages de 50.
const KINDS: ChangelogKind[] = ["all", "site", "wiki"];

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  if (params.get("scope") === "feed") {
    const skip = Math.max(0, Number(params.get("skip")) || 0);
    const k = params.get("kind") as ChangelogKind;
    return NextResponse.json(await getChangelogPage(skip, 50, KINDS.includes(k) ? k : "all"));
  }
  const type = params.get("type");
  const entries = await prisma.changelogEntry.findMany({
    where: type === "site" ? { type: "site" } : undefined,
    orderBy: { createdAt: "desc" },
    take: type === "site" ? 30 : 100,
  });
  return NextResponse.json(entries);
}
