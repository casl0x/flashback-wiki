import { prisma, readOptional } from "@/lib/db";
import { isLienType, type GroupeLienView } from "@/lib/groupe-lien-kinds";
import { unstable_cache } from "next/cache";

/** Tous les liens entre groupes. Liste vide tant que la migration n'est pas appliquée. */
async function loadLiens(): Promise<GroupeLienView[]> {
  const rows = await readOptional(() => prisma.groupeLien.findMany({ orderBy: { createdAt: "asc" } }), []);
  return rows.flatMap((r) =>
    isLienType(r.type)
      ? [{ id: r.id, type: r.type, note: r.note, versionId: r.versionId, a: r.groupeAId, b: r.groupeBId }]
      : [],
  );
}

export const getGroupeLiens = unstable_cache(loadLiens, ["groupe-liens-v2"], {
  revalidate: 300,
  tags: ["wiki-data"],
});
