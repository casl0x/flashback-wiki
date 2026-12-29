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
import { QueueShortcuts } from "./QueueShortcuts";
import { TypeFilter } from "./TypeFilter";
import {
  CreationReview,
  LinkRequestReview,
  ReportReview,
  SuggestionReview,
} from "./Reviews";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ tab?: string; id?: string; file?: string; filtre?: string; type?: string }>;
};

// « Pas encore pris » est la vue par défaut : c'est ce qui reste à faire.
const FILTRES = [
  { key: "libres", label: "Pas encore pris" },
  { key: "miens", label: "Pris par moi" },
  { key: "tous", label: "Tous" },
] as const;
const DEFAULT_FILTRE = "libres";

const TYPES = [
  { key: "tous", label: "Tous les types" },
  { key: "modification", label: "Modifications" },
  { key: "nouveau", label: "Nouveaux persos" },
  { key: "relation", label: "Relations" },
  { key: "musique", label: "Musiques" },
  { key: "groupe", label: "Entreprises et groupes" },
  { key: "lore", label: "Lore" },
] as const;

export default async function ModerationPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { userId } = await auth();
  const level = await getAdminLevel(userId);
  const allowed = allowedModTabs(level);
  const tabs = MOD_TABS.filter((t) => allowed.includes(t.key));
  // « Tout » (par défaut) réunit les files accessibles ; un onglet interdit retombe dessus.
  const tab: ModTab | "tout" = tabs.some((t) => t.key === sp.tab) ? (sp.tab as ModTab) : "tout";
  const [counts, allItems] = await Promise.all([
    countPending(level),
    tab === "tout"
      ? Promise.all(tabs.map((t) => loadQueue(t.key))).then((qs) =>
          qs.flat().sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        )
      : loadQueue(tab),
  ]);
  // Un lien direct vers un élément déjà pris (tableau de bord, bulle de discussion…) l'affiche
  // quand même : on passe alors sur « Tous » plutôt que de montrer un autre élément.
  const linkedTaken = !!sp.id && allItems.some((i) => i.id === sp.id && i.claim);
  const filtre = FILTRES.some((f) => f.key === sp.filtre)
    ? sp.filtre!
    : linkedTaken
      ? "tous"
      : DEFAULT_FILTRE;
  // Le filtre par type n'existe que pour les propositions.
  const type =
    tab === "propositions" && TYPES.some((t) => t.key === sp.type) ? sp.type! : "tous";
  const byClaim = allItems.filter((i) =>
    filtre === "libres" ? !i.claim : filtre === "miens" ? i.claim?.userId === userId : true,
  );
  const items = byClaim.filter((i) => type === "tous" || i.type === type);
  const typeCount = (k: string) =>
    k === "tous" ? byClaim.length : byClaim.filter((i) => i.type === k).length;
  const fq = `${filtre === DEFAULT_FILTRE ? "" : `&filtre=${filtre}`}${type === "tous" ? "" : `&type=${type}`}`;
  const typeQ = type === "tous" ? "" : `&type=${type}`;
  const filtreQ = filtre === DEFAULT_FILTRE ? "" : `&filtre=${filtre}`;

  // En vue « Tout », un même id peut exister dans deux files : on cible aussi par file.
  const sameItem = (i: (typeof items)[number]) =>
    i.id === sp.id && (tab !== "tout" || !sp.file || i.tab === sp.file);
  const selected = items.find(sameItem) ?? items[0];
  const selectedId = selected?.id;
  const selectedTab: ModTab = selected?.tab ?? (tab === "tout" ? "propositions" : tab);
  const idx = selected ? items.indexOf(selected) : -1;
  const itemHref = (i: (typeof items)[number]) =>
    `/admin/moderation?tab=${tab}&id=${i.id}${tab === "tout" ? `&file=${i.tab}` : ""}${fq}`;
  // Après une action, on passe à l'élément suivant (ou précédent s'il n'y en a plus).
  const next = items[idx + 1] ?? items[idx - 1] ?? null;
  const nextHref = next ? itemHref(next) : `/admin/moderation?tab=${tab}${fq}`;
  // Raccourcis J / K : élément suivant / précédent.
  const downHref = items[idx + 1] ? itemHref(items[idx + 1]) : null;
  const upHref = idx > 0 ? itemHref(items[idx - 1]) : null;

  let detail: React.ReactNode = null;
  if (selectedId) {
    if (selectedTab === "propositions") {
      const d = await loadSuggestionDetail(selectedId);
      if (d) detail = <SuggestionReview d={d} nextHref={nextHref} />;
    } else if (selectedTab === "creations") {
      const d = await loadCreationDetail(selectedId);
      if (d) detail = <CreationReview d={d} nextHref={nextHref} />;
    } else if (selectedTab === "signalements") {
      const d = await loadReportDetail(selectedId);
      if (d) detail = <ReportReview d={d} nextHref={nextHref} />;
    } else {
      const d = await loadLinkRequestDetail(selectedId);
      if (d) detail = <LinkRequestReview d={d} nextHref={nextHref} />;
    }
  }

  return (
    <>
      <QueueShortcuts upHref={upHref} downHref={downHref} />
      <PageHeader
        title="Boîte de réception"
        meta="Raccourcis : J élément suivant · K élément précédent"
      />
      <LinkTabs
        tabs={[
          ...(tabs.length > 1
            ? [{ href: "/admin/moderation?tab=tout", label: "Tout", count: counts.total, active: tab === "tout" }]
            : []),
          ...tabs.map((t) => ({
            href: `/admin/moderation?tab=${t.key}`,
            label: t.label,
            count: counts[t.key],
            active: t.key === tab || (tab === "tout" && tabs.length === 1),
          })),
        ]}
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-wrap gap-2">
          {FILTRES.map((f) => (
            <Link
              key={f.key}
              href={`/admin/moderation?tab=${tab}${f.key === DEFAULT_FILTRE ? "" : `&filtre=${f.key}`}${typeQ}`}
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
          <TypeFilter
            label="Type"
            value={type}
            options={TYPES.map((t) => ({
              key: t.key,
              label: t.label,
              count: typeCount(t.key),
              href: `/admin/moderation?tab=${tab}${filtreQ}${t.key === "tous" ? "" : `&type=${t.key}`}`,
            }))}
          />
        )}
      </div>

      {items.length === 0 ? (
        <Empty>
          {allItems.length === 0
            ? "Rien en attente dans cet onglet."
            : filtre === "libres"
              ? "Tout est déjà pris en charge."
              : "Aucun élément ne correspond à ce filtre."}
        </Empty>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <nav
            aria-label="File d’attente"
            className="flex max-h-[70vh] min-w-0 flex-[1_1_280px] flex-col overflow-y-auto rounded-[10px] border border-[#23262D] lg:max-w-85"
          >
            {items.map((i) => {
              const on = i === selected;
              return (
                <Link
                  key={`${i.tab}-${i.id}`}
                  href={itemHref(i)}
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
                tab={selectedTab}
                itemId={selectedId}
                claim={items[idx]?.claim ?? null}
                meId={userId}
              />
            )}
            {/* Pris par un autre admin : tout est consultable mais aucun bouton n'agit. */}
            <fieldset
              disabled={!!items[idx]?.claim && items[idx]?.claim?.userId !== userId}
              className="contents"
            >
              {detail ?? <Empty>Élément introuvable.</Empty>}
            </fieldset>
          </div>
        </div>
      )}
    </>
  );
}
