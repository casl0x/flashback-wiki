import { Empty, LinkTabs, PageHeader } from "@/app/_composents/admin/ui";
import { getAdminLevel } from "@/lib/admin/auth";
import { ago } from "@/lib/admin/format";
import {
  MOD_TABS,
  allowedModTabs,
  countPending,
  loadCreationDetail,
  loadLinkRequestDetail,
  loadQueue,
  loadReportDetail,
  loadSuggestionDetail,
  type ModTab,
} from "@/lib/admin/moderation";
import { cn } from "@/lib/utils";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { ClaimBar } from "./ClaimBar";
import {
  CreationReview,
  LinkRequestReview,
  ReportReview,
  SuggestionReview,
} from "./Reviews";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ tab?: string; id?: string; filtre?: string; type?: string }>;
};

const FILTRES = [
  { key: "tous", label: "Tous" },
  { key: "libres", label: "Pas encore pris" },
  { key: "miens", label: "Pris par moi" },
] as const;

const TYPES = [
  { key: "tous", label: "Tous les types" },
  { key: "modification", label: "Modifications" },
  { key: "nouveau", label: "Nouveaux persos" },
  { key: "relation", label: "Relations" },
  { key: "musique", label: "Musiques" },
  { key: "groupe", label: "Entreprises et groupes" },
] as const;

export default async function ModerationPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { userId } = await auth();
  const level = await getAdminLevel(userId);
  const allowed = allowedModTabs(level);
  const tabs = MOD_TABS.filter((t) => allowed.includes(t.key));
  // Un onglet interdit (URL tapée à la main) retombe sur Propositions.
  const tab: ModTab = tabs.some((t) => t.key === sp.tab)
    ? (sp.tab as ModTab)
    : "propositions";
  const [counts, allItems] = await Promise.all([countPending(level), loadQueue(tab)]);
  const filtre = FILTRES.some((f) => f.key === sp.filtre) ? sp.filtre! : "tous";
  // Le filtre par type n'existe que pour les propositions.
  const type =
    tab === "propositions" && TYPES.some((t) => t.key === sp.type) ? sp.type! : "tous";
  const byClaim = allItems.filter((i) =>
    filtre === "libres" ? !i.claim : filtre === "miens" ? i.claim?.userId === userId : true,
  );
  const items = byClaim.filter((i) => type === "tous" || i.type === type);
  const typeCount = (k: string) =>
    k === "tous" ? byClaim.length : byClaim.filter((i) => i.type === k).length;
  const fq = `${filtre === "tous" ? "" : `&filtre=${filtre}`}${type === "tous" ? "" : `&type=${type}`}`;
  const typeQ = type === "tous" ? "" : `&type=${type}`;
  const filtreQ = filtre === "tous" ? "" : `&filtre=${filtre}`;

  const selectedId = items.some((i) => i.id === sp.id) ? sp.id! : items[0]?.id;
  const idx = items.findIndex((i) => i.id === selectedId);
  // Après une action, on passe à l'élément suivant (ou précédent s'il n'y en a plus).
  const nextId = items[idx + 1]?.id ?? items[idx - 1]?.id ?? null;
  const nextHref = `/admin/moderation?tab=${tab}${nextId ? `&id=${nextId}` : ""}${fq}`;

  let detail: React.ReactNode = null;
  if (selectedId) {
    if (tab === "propositions") {
      const d = await loadSuggestionDetail(selectedId);
      if (d) detail = <SuggestionReview d={d} nextHref={nextHref} />;
    } else if (tab === "creations") {
      const d = await loadCreationDetail(selectedId);
      if (d) detail = <CreationReview d={d} nextHref={nextHref} />;
    } else if (tab === "signalements") {
      const d = await loadReportDetail(selectedId);
      if (d) detail = <ReportReview d={d} nextHref={nextHref} />;
    } else {
      const d = await loadLinkRequestDetail(selectedId);
      if (d) detail = <LinkRequestReview d={d} nextHref={nextHref} />;
    }
  }

  return (
    <>
      <PageHeader title="Modération" />
      <LinkTabs
        tabs={tabs.map((t) => ({
          href: `/admin/moderation?tab=${t.key}`,
          label: t.label,
          count: counts[t.key],
          active: t.key === tab,
        }))}
      />

      <div className="flex flex-wrap gap-2">
        {FILTRES.map((f) => (
          <Link
            key={f.key}
            href={`/admin/moderation?tab=${tab}${f.key === "tous" ? "" : `&filtre=${f.key}`}${typeQ}`}
            aria-current={f.key === filtre ? "true" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-[13px] font-semibold",
              f.key === filtre
                ? "border-[#2F6FEB] bg-[#1A2233] text-[#ECECEE]"
                : "border-[#23262D] bg-[#15171B] text-[#9AA0AA] hover:text-[#ECECEE]",
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {tab === "propositions" && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par type">
          {TYPES.map((t) => {
            const n = typeCount(t.key);
            const on = t.key === type;
            return (
              <Link
                key={t.key}
                href={`/admin/moderation?tab=${tab}${filtreQ}${t.key === "tous" ? "" : `&type=${t.key}`}`}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-[13px] font-semibold",
                  on
                    ? "border-[#2F6FEB] bg-[#1A2233] text-[#ECECEE]"
                    : "border-[#23262D] bg-[#15171B] text-[#9AA0AA] hover:text-[#ECECEE]",
                )}
              >
                {t.label} <span className="font-normal opacity-70">{n}</span>
              </Link>
            );
          })}
        </div>
      )}

      {items.length === 0 ? (
        <Empty>
          {allItems.length === 0
            ? "Rien en attente dans cet onglet."
            : "Aucun élément ne correspond à ce filtre."}
        </Empty>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <nav
            aria-label="File d’attente"
            className="flex max-h-[70vh] min-w-0 flex-[1_1_280px] flex-col overflow-y-auto rounded-[10px] border border-[#23262D] lg:max-w-85"
          >
            {items.map((i) => {
              const on = i.id === selectedId;
              return (
                <Link
                  key={i.id}
                  href={`/admin/moderation?tab=${tab}&id=${i.id}${fq}`}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "flex flex-col gap-0.5 border-b border-l-[3px] border-b-[#23262D] px-3.5 py-3 last:border-b-0",
                    on
                      ? "border-l-[#2F6FEB] bg-[#1A2233]"
                      : "border-l-transparent bg-[#15171B] hover:bg-[#1A1D23]",
                  )}
                >
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: i.color }}
                  >
                    {i.kind}
                  </span>
                  <span className="font-semibold">{i.title}</span>
                  {i.replied && (
                    <span className="w-fit rounded-full bg-[#13213A] px-2 py-0.5 text-[11px] font-bold text-[#8AB4FF]">
                      Réponse reçue
                    </span>
                  )}
                  <span className="text-[12px] text-[#9AA0AA]">
                    par {i.author} · {ago(i.createdAt)}
                  </span>
                  <span
                    className="w-fit rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={
                      i.claim
                        ? i.claim.userId === userId
                          ? { background: "#12301F", color: "#6EE7A0" }
                          : { background: "#13213A", color: "#8AB4FF" }
                        : { background: "#33210F", color: "#F6B26B" }
                    }
                  >
                    {i.claim
                      ? i.claim.userId === userId
                        ? "Pris par toi"
                        : `Pris par ${i.claim.name}`
                      : "Pas encore pris"}
                  </span>
                </Link>
              );
            })}
          </nav>
          <div className="min-w-0 flex-[999_1_520px]">
            {detail && selectedId && (
              <ClaimBar
                tab={tab}
                itemId={selectedId}
                claim={items[idx]?.claim ?? null}
                meId={userId}
              />
            )}
            {detail ?? <Empty>Élément introuvable.</Empty>}
          </div>
        </div>
      )}
    </>
  );
}
