import { ButtonLink, Notice, PageHeader } from "@/app/_composents/admin/ui";
import { getCurrentVersionId } from "@/lib/current-version";
import { prisma, readOptional } from "@/lib/db";
import { versionRank } from "@/lib/version-rank";
import LiensManager from "./LiensManager";

export const dynamic = "force-dynamic";

export default async function RelationsPage() {
  const [liens, groupes, versions, current] = await Promise.all([
    // null tant que la migration n'est pas appliquée : la page l'explique au lieu d'échouer.
    readOptional(() => prisma.groupeLien.findMany({ orderBy: { createdAt: "asc" } }), null),
    prisma.groupe.findMany({ orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    prisma.version.findMany({ select: { id: true, color: true } }),
    getCurrentVersionId(),
  ]);
  const sorted = [...versions].sort((a, b) => versionRank(a.id) - versionRank(b.id));

  return (
    <>
      <PageHeader
        title="Liens entre groupes"
        meta="L'organigramme du site se dessine tout seul à partir de cette liste."
        actions={
          <ButtonLink href="/personnages?vue=groupes" target="_blank">
            Voir l&apos;organigramme
          </ButtonLink>
        }
      />
      {liens ? (
        <LiensManager
          liens={liens.map(({ id, type, note, versionId, groupeAId, groupeBId }) => ({
            id,
            type,
            note: note ?? "",
            versionId,
            groupeAId,
            groupeBId,
          }))}
          groupes={groupes}
          versions={sorted}
          defaultVersion={current ?? sorted.at(-1)?.id ?? ""}
        />
      ) : (
        <Notice tone="error">
          La base de données n&apos;a pas encore la table des liens. Elle arrive avec la mise en ligne de cette version.
        </Notice>
      )}
    </>
  );
}
