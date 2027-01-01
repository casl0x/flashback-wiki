import { Empty } from "@/app/_composents/admin/ui";
import { CHANGELOG_STYLE, ago } from "@/lib/admin/format";
import { prisma } from "@/lib/db";
import SiteUpdateForm from "./SiteUpdateForm";

/** Onglet « Nouveautés du site » : ajout d'une mise à jour et historique public. */
export default async function SiteUpdates() {
  const entries = await prisma.changelogEntry.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div className="flex flex-col gap-2.5">
      <SiteUpdateForm />
      <span className="text-[14px] text-soft">
        Les 100 dernières entrées de la page publique « Mises à jour ».
      </span>
      {entries.length === 0 ? (
        <Empty>Aucune entrée.</Empty>
      ) : (
        <ol className="m-0 list-none overflow-hidden rounded-md border border-line p-0">
          {entries.map((e) => {
            const st = CHANGELOG_STYLE[e.type] ?? {
              label: e.type,
              color: "#D6CBE6",
            };
            return (
              <li
                key={e.id}
                className="flex flex-wrap items-center gap-3 border-b border-line bg-panel px-3 py-2.5 last:border-b-0"
              >
                <span
                  className="w-38 flex-none rounded bg-raise px-2 py-0.5 text-center text-[14px] font-bold"
                  style={{ color: st.color }}
                >
                  {st.label}
                </span>
                <span className="min-w-0 flex-1">
                  <strong>{e.label}</strong>
                  {e.detail && (
                    <span className="text-soft">, {e.detail}</span>
                  )}
                </span>
                <span className="text-[14px] text-soft">
                  {ago(e.createdAt)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
