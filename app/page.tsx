import HistoryLink from "@/app/_composents/homepage/HistoryLink";
import HomeHero from "@/app/_composents/homepage/HomeHero";
import HomeLives from "@/app/_composents/homepage/HomeLives";
import RecentUpdates from "@/app/_composents/homepage/RecentUpdates";
import StaffPendingBanner from "@/app/_composents/homepage/StaffPendingBanner";
import TopContributors from "@/app/_composents/homepage/TopContributors";
import TopPages from "@/app/_composents/homepage/TopPages";
import { Poll } from "@/app/_composents/Poll";
import ProposeMenu from "@/app/_composents/proposal/ProposeMenu";
import { btn } from "@/app/_composents/v3/ui";
import { getHomeVersions, getLastEpisode } from "@/lib/home";
import { loreStory } from "@/lib/lore";
import { getPlayersList } from "@/lib/player-page";
import { stripFormatting, stripMentions } from "@/lib/utils";
import { Play } from "lucide-react";
import Link from "next/link";

export default async function HomePage() {
  const [versions, players, episode] = await Promise.all([
    getHomeVersions(),
    getPlayersList().catch(() => []),
    getLastEpisode().catch(() => null),
  ]);
  const streamers = players.filter((p) => p.badges.includes("streamer") && p.chaines.length > 0);
  const clips = episode?.event.clips.length ?? 0;
  // Extrait sans mise en forme : un événement textuel peut contenir des titres et des listes.
  const story = episode ? stripFormatting(stripMentions(loreStory(episode.event))).replace(/^#{1,3}\s.*$|^\s*(>|[-*•])\s+/gm, "").trim() : "";

  return (
    <main className="text-[16px]">
      <HomeHero versions={versions} />

      <div className="wrap-v3 pt-6 empty:hidden">
        <StaffPendingBanner />
      </div>

      <section className="wrap-v3 grid gap-10 pt-10 lg:grid-cols-[1.7fr_1fr]">
        <HomeLives players={streamers} />
        {episode && (
          <div className="flex min-w-0 flex-col gap-5">
            <h2 className="h2-v3">Dernier épisode</h2>
            <Link
              href={`/explorer/lore?v=${encodeURIComponent(episode.version)}&e=${episode.event.id}`}
              className="flex flex-1 flex-col justify-between gap-5 rounded-md bg-violet p-6 text-white no-underline transition-colors hover:bg-[#6D28D9]"
            >
              <span className="display text-[36px]">{episode.event.titre}</span>
              {story && <span className="line-clamp-4">{story}</span>}
              <span className="flex items-center gap-2.5 font-bold">
                <Play className="h-5 w-5 fill-current" aria-hidden />
                {clips > 1 ? `Revoir les ${clips} clips` : clips === 1 ? "Revoir le clip" : `Lire l’histoire de la ${episode.version}`}
              </span>
            </Link>
          </div>
        )}
      </section>

      <TopPages title="Les plus consultés ce mois-ci" limit={5} since="30d" />

      <section className="wrap-v3 grid gap-12 pb-20 pt-16 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="h2-v3">Quoi de neuf sur le wiki</h2>
            <HistoryLink />
          </div>
          <RecentUpdates />
        </div>
        <div className="flex min-w-0 flex-col gap-12">
          <TopContributors />
          <Poll />
        </div>
      </section>

      <section className="bg-lilac text-ink">
        <div className="wrap-v3 flex flex-wrap items-center justify-between gap-6 py-12">
          <div className="min-w-0 flex-[1_1_420px]">
            <h2 className="h2-v3">Une erreur, un perso manquant ?</h2>
            <p className="m-0 mt-2.5 text-[18px]">
              Corrige une fiche en deux minutes, ou passe nous le dire sur le Discord.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ProposeMenu label="Proposer un ajout" className={btn.ink} />
            <a href="https://discord.gg/9B5dn8EVsw" target="_blank" rel="noopener noreferrer" className={btn.inkOutline}>
              Rejoindre le Discord
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
