export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { visibleCharacter } from "@/lib/hidden-characters";
import { NextRequest, NextResponse } from "next/server";

/** Recherche légère de personnages (nom ou pseudo du joueur) pour les formulaires de proposition. */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json([]);
  const rows = await prisma.character.findMany({
    where: {
      ...visibleCharacter,
      OR: [
        { nom: { contains: q, mode: "insensitive" } },
        { player: { pseudo: { contains: q, mode: "insensitive" } } },
      ],
    },
    orderBy: { nom: "asc" },
    take: 12,
    select: { id: true, nom: true, player: { select: { pseudo: true } } },
  });
  return NextResponse.json(
    rows.map((c) => ({ id: c.id, nom: c.nom, joueur: c.player?.pseudo ?? null })),
  );
}
