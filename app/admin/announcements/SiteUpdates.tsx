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
      <span className="text-[12px] text-[#9AA0AA]">
        Les 100 dernières entrées de la page publique « Mises à jour ».
      </span>
      {entries.length === 0 ? (
        <Empty>Aucune entrée.</Empty>
      ) : (
        <ol className="m-0 list-none overflow-hidden rounded-[10px] border border-[#23262D] p-0">
          {entries.map((e) => {
            const st = CHANGELOG_STYLE[e.type] ?? {
              label: e.type,
              color: "#C4C7CF",
            };
            return (
              <li
                key={e.id}
                className="flex flex-wrap items-center gap-3 border-b border-[#23262D] bg-[#15171B] px-3 py-2.5 last:border-b-0"
              >
                <span
                  className="w-38 flex-none rounded bg-[#1F2228] px-2 py-0.5 text-center text-[11px] font-bold"
                  style={{ color: st.color }}
                >
                  {st.label}
                </span>
                <span className="min-w-0 flex-1">
                  <strong>{e.label}</strong>
                  {e.detail && (
                    <span className="text-[#9AA0AA]"> · {e.detail}</span>
                  )}
                </span>
                <span className="text-[12px] text-[#9AA0AA]">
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
