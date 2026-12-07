import { getAdminLevel } from "@/lib/admin/auth";
import { canAccess } from "@/lib/admin/permissions";
import { prisma } from "@/lib/db";
import { GROUPE_TYPE_META } from "@/lib/groupe-types";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TAKE = 6;

/** Recherche de la palette ⌘K de l'admin : personnages, joueurs et organisations. */
export async function GET(req: Request) {
  const { userId } = await auth();
  const level = await getAdminLevel(userId);
  if (!level) return NextResponse.json([], { status: 403 });

  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json([]);
  const contains = { contains: q, mode: "insensitive" as const };

  const [characters, players, groupes] = await Promise.all([
    canAccess(level, "characters")
      ? prisma.character.findMany({
          where: { nom: contains },
          orderBy: { nom: "asc" },
          take: TAKE,
          select: { id: true, nom: true, player: { select: { pseudo: true } } },
        })
      : [],
    canAccess(level, "players")
      ? prisma.player.findMany({
          where: { pseudo: contains },
          orderBy: { pseudo: "asc" },
          take: TAKE,
          select: { id: true, pseudo: true, _count: { select: { characters: true } } },
        })
      : [],
    canAccess(level, "groupes")
      ? prisma.groupe.findMany({
          where: { nom: contains },
          orderBy: { nom: "asc" },
          take: TAKE,
          select: { id: true, nom: true, type: true },
        })
      : [],
  ]);

  return NextResponse.json([
    ...characters.map((c) => ({ kind: "character", id: c.id, label: c.nom, sub: c.player?.pseudo ?? null })),
    ...players.map((p) => ({
      kind: "player",
      id: p.id,
      label: p.pseudo,
      sub: `${p._count.characters} perso${p._count.characters > 1 ? "s" : ""}`,
    })),
    ...groupes.map((g) => ({ kind: "groupe", id: g.id, label: g.nom, sub: GROUPE_TYPE_META[g.type].label })),
  ]);
}
