import { prisma } from "@/lib/db";

/** Id de la version marquée « en cours » (une seule à la fois), ou null. */
export async function getCurrentVersionId(): Promise<string | null> {
  const v = await prisma.version.findFirst({ where: { enCours: true }, select: { id: true } });
  return v?.id ?? null;
}
