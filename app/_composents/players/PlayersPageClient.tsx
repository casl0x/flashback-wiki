"use client";

import { useSearch } from "@/app/_composents/SearchContext";
import EmptyState from "@/app/_composents/EmptyState";
import {
  FilterChip,
  FilterOption,
  FilterPanel,
  FilterRow,
  FilterSearch,
  FilterSummary,
  FilterToggle,
} from "@/app/_composents/v3/filters";
import { Portrait, pick } from "@/app/_composents/v3/ui";
import type { PlayerListItem } from "@/lib/player-page";
import { matchesSearch, type StreamPlatform } from "@/lib/utils";
import Link from "next/link";
import { useMemo, useState } from "react";
import LiveSection, { type LivePlayer } from "./LiveSection";
import { liveStatusFor, useLiveStatus } from "./useLiveStatus";

type PlatformFilter = "all" | StreamPlatform;
type SortOrder = "az" | "persos";

const PAGE = 48;

// Catégorie du live : « Grand Theft Auto V » sur Twitch et Kick (mais pas GTA VI).
const isGta5 = (gameName: string | null) =>
  !!gameName && /grand theft auto v\b|\bgta ?(v|5)\b/i.test(gameName);

export default function PlayersPageClient({
  players,
}: {
  players: PlayerListItem[];
}) {
  const ctx = useSearch();
  const [localQuery, setLocalQuery] = useState("");
  const query = ctx?.query ?? localQuery;
  const setQuery = ctx?.setQuery ?? setLocalQuery;

  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all");
  const [streamersOnly, setStreamersOnly] = useState(false);
  const [gtaOnly, setGtaOnly] = useState(false);
  const [sort, setSort] = useState<SortOrder>("az");
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const { twitch, kick, loaded } = useLiveStatus();

  const lives: LivePlayer[] = useMemo(() => {
    const result: LivePlayer[] = [];
    for (const player of players) {
      if (!player.badges.includes("streamer")) continue;
      for (const channel of player.chaines) {
        const status = liveStatusFor(
          channel.platform,
          channel.username,
          twitch,
          kick,
        );
        if (status?.isLive) {
          result.push({ player, channel, status });
          break;
        }
      }
    }
    return result;
  }, [players, twitch, kick]);

  const visibleLives = useMemo(
    () => (gtaOnly ? lives.filter(({ status }) => isGta5(status.gameName)) : lives),
    [lives, gtaOnly],
  );

  const activeFilterCount = (platformFilter !== "all" ? 1 : 0) + (streamersOnly ? 1 : 0);

  const filtered = useMemo(() => {
    const result = players.filter(
      (p) =>
        (matchesSearch(p.pseudo, query) || p.characters.some((c) => matchesSearch(c.nom, query))) &&
        (!streamersOnly || (p.badges.includes("streamer") && p.chaines.length > 0)) &&
        (platformFilter === "all" || p.chaines.some((c) => c.platform === platformFilter)),
    );
    result.sort((a, b) =>
      sort === "az"
        ? a.pseudo.localeCompare(b.pseudo, "fr")
        : b.characterCount - a.characterCount || a.pseudo.localeCompare(b.pseudo, "fr"),
    );
    return result;
  }, [players, query, platformFilter, streamersOnly, sort]);

  const resetFilters = () => {
    setPlatformFilter("all");
    setStreamersOnly(false);
  };
  const shown = filtered.slice(0, limit);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h1 className="display m-0 text-[clamp(56px,9vw,116px)] leading-[0.95]">Les joueurs</h1>
        <p className="m-0 text-[17px] text-soft">
          {lives.length > 0 && `${lives.length} en live, `}
          {players.length} sur le wiki
        </p>
      </header>

      {lives.length > 0 ? (
        <div className="flex flex-col gap-4">
          {lives.length > 1 && (
            <div>
              <button
                type="button"
                aria-pressed={gtaOnly}
                onClick={() => setGtaOnly((v) => !v)}
                className={pick(gtaOnly)}
                title="Ne garder que les lives sur Grand Theft Auto V"
              >
                Live sur GTA V
              </button>
            </div>
          )}
          {visibleLives.length > 0 ? (
            <LiveSection lives={visibleLives} />
          ) : (
            <p className="m-0 rounded-md bg-panel p-6 text-[17px] text-soft">Aucun live sur GTA V pour l’instant.</p>
          )}
        </div>
      ) : (
        <p className="m-0 rounded-md bg-panel p-6 text-[17px] text-soft">
          {loaded ? "Personne n’est en live sur Flashback pour l’instant." : "On regarde qui est en live…"}
        </p>
      )}

      <section aria-labelledby="tous-h" className="mt-4 flex flex-col gap-4">
        <h2 id="tous-h" className="h2-v3 m-0">
          Tous les joueurs
        </h2>
        <div className="flex flex-wrap gap-2">
          <FilterSearch
            value={query}
            onValue={(v) => {
              setQuery(v);
              setLimit(PAGE);
            }}
            placeholder="Chercher un joueur ou son perso"
          />
          <FilterToggle open={showFilters} count={activeFilterCount} onClick={() => setShowFilters((v) => !v)} />
          <button
            type="button"
            onClick={() => setSort(sort === "az" ? "persos" : "az")}
            className="inline-flex min-h-13 cursor-pointer items-center rounded-md bg-panel px-5 text-[16px] font-bold hover:bg-raise"
          >
            {sort === "az" ? "De A à Z" : "Plus de persos"}
          </button>
        </div>
        {showFilters && (
          <FilterPanel>
            <FilterRow title="Plateforme">
              {(["twitch", "kick"] as const).map((p) => (
                <FilterOption key={p} on={platformFilter === p} onClick={() => setPlatformFilter(platformFilter === p ? "all" : p)}>
                  {p === "twitch" ? "Twitch" : "Kick"}
                </FilterOption>
              ))}
            </FilterRow>
            <FilterRow title="Activité">
              <FilterOption on={streamersOnly} onClick={() => setStreamersOnly((v) => !v)}>
                Streamers actifs
              </FilterOption>
            </FilterRow>
          </FilterPanel>
        )}
        <FilterSummary
          onReset={activeFilterCount > 0 ? resetFilters : undefined}
          count={`${filtered.length} joueur${filtered.length > 1 ? "s" : ""}`}
        >
          {platformFilter !== "all" && (
            <FilterChip label={platformFilter === "twitch" ? "Twitch" : "Kick"} onRemove={() => setPlatformFilter("all")} />
          )}
          {streamersOnly && <FilterChip label="Streamers actifs" onRemove={() => setStreamersOnly(false)} />}
        </FilterSummary>

        {filtered.length === 0 ? (
          <EmptyState message={query ? `Aucun joueur ne correspond à « ${query} ».` : "Aucun joueur ne correspond à ces filtres."} />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((p) => (
              <PlayerGridCard key={p.id} player={p} />
            ))}
          </div>
        )}
        {shown.length < filtered.length && (
          <button
            type="button"
            onClick={() => setLimit((n) => n + PAGE)}
            className="mt-2 min-h-13 cursor-pointer rounded-md bg-panel text-[16px] font-bold hover:bg-raise"
          >
            Afficher plus de joueurs ({filtered.length - shown.length})
          </button>
        )}
      </section>
    </div>
  );
}

function PlayerGridCard({ player }: { player: PlayerListItem }) {
  return (
    <Link
      href={`/joueurs/${player.id}`}
      className="group flex min-w-0 flex-col gap-4 overflow-hidden rounded-md bg-panel px-4.5 pt-3.5 text-foreground no-underline hover:bg-raise"
    >
      <span className="flex items-baseline justify-between gap-3">
        <strong className="display truncate text-[30px] group-hover:underline">{player.pseudo}</strong>
        <span className="flex-none text-[15px] text-soft">
          {player.characterCount} perso{player.characterCount > 1 ? "s" : ""}
        </span>
      </span>
      <span className="mt-auto flex h-22 gap-1.5">
        {player.characters.map((c) => (
          <Portrait
            key={c.id}
            nom={c.nom}
            imageUrl={c.imageUrl}
            color={c.color}
            size={88}
            gray={c.etatVie === "MORT"}
            className="min-w-0 shrink rounded-b-none"
          />
        ))}
      </span>
    </Link>
  );
}
