export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { PARCOURS_TYPES } from "@/lib/groupe-types";
import { NextResponse } from "next/server";

/** Entreprises et services publics avec leurs grades et sections, pour les formulaires de proposition. */
export async function GET() {
  const groupes = await prisma.groupe.findMany({
    where: { type: { in: PARCOURS_TYPES } },
    orderBy: { nom: "asc" },
    select: {
      nom: true,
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
      grades: g.grades.map((x) => x.nom),
      sections: g.sections.map((x) => ({ nom: x.nom, grades: x.grades.map((y) => y.nom) })),
    })),
  );
}
