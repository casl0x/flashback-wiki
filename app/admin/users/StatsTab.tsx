import { prisma } from "@/lib/db";
import { anton } from "@/lib/fonts";
import { cn } from "@/lib/utils";

const DAY = 86_400_000;
const WEEKS = 12;

const KIND_LABELS: Record<string, string> = {
  character: "Fiches perso",
  relation: "Relations",
  sound: "Musiques",
  groupe: "Groupes",
};

const CREATOR_TYPE_LABELS: Record<string, string> = {
  ARTISTE: "Artiste",
  EDITEUR: "Éditeur",
  BESTOF: "Best-of",
};

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

/** Lundi 00:00 UTC de la semaine de `d`. */
function weekStart(d: Date) {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x;
}

const weekFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

function Tile({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  color: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-[10px] border border-[#23262D] bg-[#15171B] p-4">
      <span className="text-[12px] font-bold uppercase tracking-widest" style={{ color }}>
        {label}
      </span>
      <span className={cn(anton.className, "text-[32px] leading-[1.05] sm:text-[40px]")}>{value}</span>
      {sub && <span className="text-[12px] text-[#9AA0AA]">{sub}</span>}
    </div>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="m-0 text-[13px] font-bold uppercase tracking-[0.12em] text-[#C4C7CF]">
      {children}
    </h2>
  );
}

/** Barre horizontale : libellé, valeur, part du total. */
function BarRow({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return (
    <div className="grid grid-cols-[minmax(90px,180px)_1fr_40px] items-center gap-3 text-[13px]">
      <span className="truncate text-[#C4C7CF]" title={label}>
        {label}
      </span>
      <span className="h-2.5 overflow-hidden rounded-full bg-[#22252B]">
        <span
          className="block h-full rounded-full"
          style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }}
        />
      </span>
      <span className="text-right font-semibold tabular-nums">{value}</span>
    </div>
  );
}

export default async function StatsTab() {
  const now = new Date().getTime();
  const d7 = new Date(now - 7 * DAY);
  const d30 = new Date(now - 30 * DAY);
  const d60 = new Date(now - 60 * DAY);
  const firstWeek = weekStart(new Date(now - (WEEKS - 1) * 7 * DAY));

  const [
    total,
    new7,
    new30,
    newPrev30,
    onboarded,
    linkedPlayers,
    pendingLinks,
    creatorsByType,
    pendingCreators,
    activeSuggesters,
    activePointUsers,
    recentSignups,
    suggestionsByStatus,
    suggestionsByKind,
    rejectReasons,
  ] = await Promise.all([
    prisma.userProfile.count(),
    prisma.userProfile.count({ where: { createdAt: { gte: d7 } } }),
    prisma.userProfile.count({ where: { createdAt: { gte: d30 } } }),
    prisma.userProfile.count({ where: { createdAt: { gte: d60, lt: d30 } } }),
    prisma.userProfile.count({ where: { onboardingComplete: true } }),
    prisma.userProfile.count({ where: { playerId: { not: null } } }),
    prisma.playerLinkRequest.count({ where: { status: "pending" } }),
    prisma.creatorRole.groupBy({ by: ["type"], where: { status: "approved" }, _count: true }),
    prisma.creatorRole.count({ where: { status: "pending" } }),
    prisma.suggestion.findMany({
      where: { createdAt: { gte: d30 }, clerkUserId: { not: null } },
      distinct: ["clerkUserId"],
      select: { clerkUserId: true },
    }),
    prisma.pointEntry.findMany({
      where: { createdAt: { gte: d30 } },
      distinct: ["userProfileId"],
      select: { userProfile: { select: { clerkUserId: true } } },
    }),
    prisma.userProfile.findMany({
      where: { createdAt: { gte: firstWeek } },
      select: { createdAt: true },
    }),
    prisma.suggestion.groupBy({ by: ["status"], where: { createdAt: { gte: d30 } }, _count: true }),
    prisma.suggestion.groupBy({ by: ["kind"], where: { createdAt: { gte: d30 } }, _count: true }),
    prisma.suggestion.groupBy({
      by: ["rejectReason"],
      where: { status: "rejected", reviewedAt: { gte: d30 }, rejectReason: { not: null } },
      _count: true,
      orderBy: { _count: { rejectReason: "desc" } },
      take: 6,
    }),
  ]);

  // Actifs : ont proposé un ajout ou reçu des points sur 30 jours.
  const active = new Set<string>([
    ...activeSuggesters.map((s) => s.clerkUserId!),
    ...activePointUsers.map((p) => p.userProfile.clerkUserId),
  ]).size;

  const creators = creatorsByType.reduce((n, c) => n + c._count, 0);
  const creatorDetail = creatorsByType
    .map((c) => `${c._count} ${CREATOR_TYPE_LABELS[c.type] ?? c.type}`)
    .join(" · ");

  const trend = new30 - newPrev30;
  const trendLabel =
    newPrev30 === 0
      ? "aucun le mois précédent"
      : `${trend >= 0 ? "+" : ""}${pct(trend, newPrev30)} % vs 30 j précédents`;

  // Inscriptions par semaine (12 dernières, la semaine en cours incluse).
  const weeks = Array.from({ length: WEEKS }, (_, i) => ({
    start: new Date(firstWeek.getTime() + i * 7 * DAY),
    count: 0,
  }));
  for (const { createdAt } of recentSignups) {
    const i = Math.floor((createdAt.getTime() - firstWeek.getTime()) / (7 * DAY));
    if (weeks[i]) weeks[i].count++;
  }
  const maxWeek = Math.max(1, ...weeks.map((w) => w.count));

  const byStatus = Object.fromEntries(suggestionsByStatus.map((s) => [s.status, s._count]));
  const accepted = byStatus.accepted ?? 0;
  const rejected = byStatus.rejected ?? 0;
  const pending = byStatus.pending ?? 0;
  const sent = accepted + rejected + pending;
  const kinds = [...suggestionsByKind].sort((a, b) => b._count - a._count);
  const maxKind = Math.max(1, ...kinds.map((k) => k._count));
  const maxReason = Math.max(1, ...rejectReasons.map((r) => r._count));

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="stats-kpi" className="flex flex-col gap-3">
        <SectionTitle id="stats-kpi">Chiffres clés</SectionTitle>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
          <Tile
            label="Membres"
            value={total}
            sub={`+${new7} sur 7 j · +${new30} sur 30 j`}
            color="#8AB4FF"
          />
          <Tile label="Nouveaux (30 j)" value={new30} sub={trendLabel} color="#4ADE80" />
          <Tile
            label="Onboarding terminé"
            value={`${pct(onboarded, total)} %`}
            sub={`${onboarded} sur ${total}`}
            color="#F0C766"
          />
          <Tile
            label="Actifs (30 j)"
            value={active}
            sub="ont proposé un ajout ou reçu des points"
            color="#22D3EE"
          />
          <Tile
            label="Joueurs liés"
            value={linkedPlayers}
            sub={`${pendingLinks} demande${pendingLinks > 1 ? "s" : ""} en attente`}
            color="#C9A2FF"
          />
          <Tile
            label="Créateurs"
            value={creators}
            sub={[creatorDetail, `${pendingCreators} en attente`].filter(Boolean).join(" · ")}
            color="#F6B26B"
          />
        </div>
      </section>

      <section aria-labelledby="stats-signups" className="flex flex-col gap-3">
        <SectionTitle id="stats-signups">Inscriptions par semaine</SectionTitle>
        <div className="rounded-[10px] border border-[#23262D] bg-[#15171B] p-4">
          <ol className="m-0 flex h-40 list-none items-end gap-1.5 p-0" aria-label="Inscriptions sur 12 semaines">
            {weeks.map((w) => (
              <li
                key={w.start.toISOString()}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                title={`Semaine du ${weekFmt.format(w.start)} : ${w.count} inscription${w.count > 1 ? "s" : ""}`}
              >
                <span className="text-[11px] font-semibold tabular-nums text-[#C4C7CF]">{w.count}</span>
                <span
                  className="w-full rounded-t-[3px] bg-[#8AB4FF]"
                  style={{ height: `${(w.count / maxWeek) * 100}%`, minHeight: w.count ? 2 : 0 }}
                />
              </li>
            ))}
          </ol>
          <div className="mt-1.5 flex gap-1.5 border-t border-[#23262D] pt-1.5">
            {weeks.map((w) => (
              <span
                key={w.start.toISOString()}
                className="min-w-0 flex-1 truncate text-center text-[10px] text-[#6E7380]"
              >
                {weekFmt.format(w.start)}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="stats-contrib" className="flex flex-col gap-3">
        <SectionTitle id="stats-contrib">Contributions (30 derniers jours)</SectionTitle>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
          <Tile label="Propositions" value={sent} sub={`${pending} en attente`} color="#8AB4FF" />
          <Tile
            label="Taux d’acceptation"
            value={accepted + rejected ? `${pct(accepted, accepted + rejected)} %` : "—"}
            sub={`${accepted} acceptée${accepted > 1 ? "s" : ""} · ${rejected} refusée${rejected > 1 ? "s" : ""}`}
            color="#4ADE80"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-2.5 rounded-[10px] border border-[#23262D] bg-[#15171B] p-4">
            <h3 className="m-0 text-[12px] font-bold uppercase tracking-widest text-[#A3A8B3]">
              Par type
            </h3>
            {kinds.length === 0 ? (
              <p className="m-0 text-[13px] text-[#9AA0AA]">Aucune proposition.</p>
            ) : (
              kinds.map((k) => (
                <BarRow
                  key={k.kind}
                  label={KIND_LABELS[k.kind] ?? k.kind}
                  value={k._count}
                  max={maxKind}
                  color="#8AB4FF"
                />
              ))
            )}
          </div>
          <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-2.5 rounded-[10px] border border-[#23262D] bg-[#15171B] p-4">
            <h3 className="m-0 text-[12px] font-bold uppercase tracking-widest text-[#A3A8B3]">
              Motifs de refus les plus fréquents
            </h3>
            {rejectReasons.length === 0 ? (
              <p className="m-0 text-[13px] text-[#9AA0AA]">Aucun refus avec motif.</p>
            ) : (
              rejectReasons.map((r) => (
                <BarRow
                  key={r.rejectReason}
                  label={r.rejectReason ?? "—"}
                  value={r._count}
                  max={maxReason}
                  color="#FF8A8E"
                />
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
