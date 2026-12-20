import { getAdminLevel } from "@/lib/admin/auth";
import { countPending } from "@/lib/admin/moderation";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Propositions en attente que personne n'a encore prises (même compte que le badge de
 * la modération), pour le bandeau de l'équipe sur la page d'accueil. Réservé à l'équipe.
 */
export async function GET() {
  const { userId } = await auth();
  const level = await getAdminLevel(userId);
  if (!level) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { propositions } = await countPending(level);
  return NextResponse.json({ propositions }, { headers: { "Cache-Control": "no-store" } });
}
