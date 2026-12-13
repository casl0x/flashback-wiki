export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

/** Groupes, entreprises, services publics et associations avec leurs grades et sections, pour les formulaires de proposition. */
export async function GET() {
  const groupes = await prisma.groupe.findMany({
    orderBy: { nom: "asc" },
    select: {
      nom: true,
      type: true,
      grades: { orderBy: { ordre: "asc" }, select: { nom: true } },
      sections: {
        orderBy: { ordre: "asc" },
        select: { nom: true, grades: { orderBy: { ordre: "asc" }, select: { nom: true } } },
      },
    },
  });
  return NextResponse.json(
    groupes.map((g) => ({
      nom: g.nom,
      type: g.type,
      grades: g.grades.map((x) => x.nom),
      sections: g.sections.map((x) => ({ nom: x.nom, grades: x.grades.map((y) => y.nom) })),
    })),
  );
}
