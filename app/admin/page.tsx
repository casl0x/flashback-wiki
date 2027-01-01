import { currentAdminSummary, getAdminLevel } from "@/lib/admin/auth";
import { INCOMPLETE_CHARACTER } from "@/lib/admin/character-list";
import { getCurrentVersionId } from "@/lib/current-version";
import { CHANGELOG_STYLE, ago } from "@/lib/admin/format";
import {
  MOD_TABS,
  allowedModTabs,
  countPending,
  loadQueue,
  type QueueItem,
} from "@/lib/admin/moderation";
import { prisma, readOptional } from "@/lib/db";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { PageHeader } from "../_composents/admin/ui";
import { fetchTopPersonnages } from "../_composents/homepage/TopPages";
import YoutubeSyncButton from "./YoutubeSyncButton";

export const dynamic = "force-dynamic";

async function topViewed() {
  try {
    return await fetchTopPersonnages(5, "30d");
  } catch {
    return null; // Variables Vercel absentes ou API indisponible.
  }
}

export default async function AdminDashboard() {
  const { userId } = await auth();
  const level = await getAdminLevel(userId);
  // Les éditeurs ne voient que la file des Propositions.
  const modTabs = allowedModTabs(level);
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  // Fiches incomplètes : on ne compte que les persos de la version en cours (s'il y en a une).
  const currentVersionId = await getCurrentVersionId();
  const incompleteWhere = currentVersionId
    ? { AND: [INCOMPLETE_CHARACTER, { versions: { some: { id: currentVersionId } } }] }
    : INCOMPLETE_CHARACTER;

  const [
    chars,
    charsMonth,
    players,
    playersMonth,
    incomplete,
    pending,
    changelog,
    journal,
    top,
    ...queues
  ] = await Promise.all([
    prisma.character.count(),
    prisma.character.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.player.count(),
    prisma.player.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.character.count({ where: incompleteWhere }),
    countPending(level),
    prisma.changelogEntry.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
    // Journal avec les noms ; vide tant que la migration n'est pas appliquée (on montre alors l'ancien).
    readOptional(() => prisma.adminChange.findMany({ orderBy: { createdAt: "desc" }, take: 8 }), []),
    topViewed(),
    ...MOD_TABS.filter((t) => modTabs.includes(t.key)).map((t) => loadQueue(t.key, 5)),
  ]);

  const queue: QueueItem[] = (queues as QueueItem[][])
    .flat()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, 6);

  const pendingDetail = MOD_TABS.filter((t) => modTabs.includes(t.key))
    .map((t) => `${pending[t.key]} ${t.label.toLowerCase()}`)
    .join(", ");
  const who = (await currentAdminSummary())?.name;

  // « À faire » d'abord, puis l'état du contenu.
  const stats = [
    {
      label: `chose${pending.total > 1 ? "s" : ""} à modérer`,
      value: pending.total,
      sub: pendingDetail,
      c: "#F5B83D",
      href: "/admin/moderation",
    },
    {
      label: `fiche${incomplete > 1 ? "s" : ""} incomplète${incomplete > 1 ? "s" : ""}${currentVersionId ? ` en ${currentVersionId}` : ""}`,
      value: incomplete,
      sub: "Sans image, joueur ou organisation",
      c: "#F2704F",
      href: currentVersionId
        ? `/admin/characters?incomplet=1&version=${encodeURIComponent(currentVersionId)}`
        : "/admin/characters?incomplet=1",
    },
    {
      label: "personnages",
      value: chars,
      sub: `${charsMonth} de plus ce mois-ci`,
      c: "#CDB4FF",
      href: "/admin/characters",
    },
    {
      label: "joueurs",
      value: players,
      sub: `${playersMonth} de plus ce mois-ci`,
      c: "#4FB0DC",
      href: "/admin/players",
    },
  ];

  return (
    <>
      <PageHeader title={who ? `Bonjour ${who}` : "Bonjour"} meta="Voici ce qui demande ton attention." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1.6fr_1.2fr_1fr_1fr]">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="flex flex-col gap-1 rounded-md p-4 text-ink no-underline transition-opacity hover:opacity-90 sm:p-5"
            style={{ background: s.c }}
          >
            <span className="display text-[clamp(52px,6vw,84px)]">{s.value.toLocaleString("fr-FR")}</span>
            <span className="text-[17px] font-bold leading-snug sm:text-[19px]">{s.label}</span>
            <span className="text-[15px]">{s.sub}</span>
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section
          aria-labelledby="todo-h"
          className="flex min-w-0 flex-[999_1_420px] flex-col gap-3"
        >
          <h2
            id="todo-h"
            className="display m-0 text-[28px]"
          >
            Les plus anciennes d&apos;abord
          </h2>
          {queue.length === 0 ? (
            <p className="m-0 rounded-md bg-panel p-4 text-soft">
              Rien à modérer.
            </p>
          ) : (
            <div className="flex flex-col overflow-hidden rounded-md">
              {queue.map((q) => (
                <Link
                  key={`${q.tab}-${q.id}`}
                  href={`/admin/moderation?tab=${q.tab}&id=${q.id}`}
                  className="flex items-center gap-3.5 border-b border-line bg-panel px-4 py-3 last:border-b-0 hover:bg-[#251C33]"
                >
                  <span
                    className="flex-none rounded bg-raise px-2 py-0.5 text-[14px] font-bold"
                    style={{ color: q.color }}
                  >
                    {q.kind}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{q.title}</span>
                    <span className="text-[14px] text-soft">
                      par {q.author}, {ago(q.createdAt)}
                    </span>
                  </span>
                  <span className="hidden text-[14px] text-soft sm:inline">
                    {q.claim ? `Pris par ${q.claim.name}` : "Non attribué"}
                  </span>
                </Link>
              ))}
            </div>
          )}
          <Link
            href="/admin/moderation"
            className="self-start text-[14px] font-semibold text-lilac hover:text-[#DCCBFF]"
          >
            Ouvrir la boîte de réception
          </Link>
        </section>

        <section
          aria-labelledby="act-h"
          className="flex min-w-0 flex-[1_1_320px] flex-col gap-3"
        >
          <h2
            id="act-h"
            className="display m-0 text-[28px]"
          >
            Dernières modifications
          </h2>
          <ol className="m-0 flex list-none flex-col gap-3.5 rounded-md bg-panel p-4">
            {journal.map((j) => (
              <li key={j.id} className="flex flex-col text-[16px]">
                <span>
                  <strong>{j.adminName}</strong> {j.action} <strong>{j.label}</strong>
                </span>
                <span className="text-[15px] text-soft">{ago(j.createdAt)}</span>
              </li>
            ))}
            {journal.length === 0 && changelog.length === 0 && (
              <li className="text-soft">Aucune modification.</li>
            )}
            {(journal.length ? [] : changelog).map((e) => {
              const st = CHANGELOG_STYLE[e.type] ?? {
                label: e.type,
                color: "#D6CBE6",
              };
              return (
                <li key={e.id} className="flex gap-2.5">
                  <span
                    aria-hidden
                    className="mt-2 h-2 w-2 flex-none rounded-full"
                    style={{ background: st.color }}
                  />
                  <span className="flex flex-col">
                    <span>
                      <strong>{e.label}</strong>, {st.label}
                      {e.detail && (
                        <span className="text-soft"> ({e.detail})</span>
                      )}
                    </span>
                    <span className="text-[14px] text-soft">
                      {ago(e.createdAt)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
          <Link href="/admin/modifications" className="self-start text-[16px] font-semibold text-lilac underline-offset-4 hover:underline focus-visible:underline">
            Toutes les modifications
          </Link>

          <h2 className="display m-0 mt-2 text-[28px]">
            Les plus consultés en 30 jours
          </h2>
          {top && top.length > 0 ? (
            <ol className="m-0 flex flex-col gap-1.5 rounded-md bg-panel py-3 pl-9 pr-4">
              {top.map((t) => (
                <li key={t.path}>
                  <Link
                    href={t.path}
                    className="text-foreground underline-offset-4 hover:underline focus-visible:underline hover:text-foreground"
                  >
                    {t.name}
                  </Link>
                  <span className="text-soft">, {t.views} vues</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="m-0 rounded-md bg-panel p-4 text-[14px] text-soft">
              Statistiques indisponibles (Vercel Web Analytics).
            </p>
          )}
        </section>
      </div>

      {level === "admin" && (
        <section aria-labelledby="yt-h" className="flex flex-col gap-3">
          <h2
            id="yt-h"
            className="display m-0 text-[28px]"
          >
            Playlist YouTube
          </h2>
          <p className="m-0 text-[14px] text-soft">
            Ajoute à la playlist les musiques du wiki qui n&apos;y sont pas encore. Rien n&apos;est retiré
            de la playlist. Environ 200 ajouts possibles par jour (quota YouTube).
          </p>
          <YoutubeSyncButton />
          <a
            href="/api/admin/youtube/connect"
            className="self-start text-[14px] font-semibold text-lilac hover:text-[#DCCBFF]"
          >
            Connecter le compte YouTube (une seule fois)
          </a>
        </section>
      )}
    </>
  );
}
