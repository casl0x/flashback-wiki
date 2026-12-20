import { prisma } from "@/lib/db";
import { pickCurrentVersionId } from "@/lib/etat-vie";

/** Id de la version actuelle (cochée « en cours », sinon la plus récente), ou null. */
export async function getCurrentVersionId(): Promise<string | null> {
  const versions = await prisma.version.findMany({ select: { id: true, enCours: true } });
  return pickCurrentVersionId(versions);
}
