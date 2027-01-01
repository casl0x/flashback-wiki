"use client";

import { KickIcon, TwitchIcon } from "@/app/_composents/icons/PlatformIcons";
import { useSearch } from "@/app/_composents/SearchContext";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import { anton } from "@/lib/fonts";
import type { PlayerListItem } from "@/lib/player-page";
import { cn, matchesSearch, type StreamPlatform } from "@/lib/utils";
import Link from "next/link";
import type { CSSProperties } from "react";
import { useMemo, useState } from "react";
import LiveSection, { type LivePlayer } from "./LiveSection";
import { liveStatusFor, useLiveStatus } from "./useLiveStatus";

type PlatformFilter = "all" | StreamPlatform;
type SortOrder = "az" | "persos";
// « live » : seulement les joueurs en live ; « tous » : tous les streamers, sans statut.
type View = "live" | "tous";

const PLATFORM_RING = { twitch: "#9146FF", kick: "#53FC18" } as const;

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
  const [view, setView] = useState<View>("live");
  const [gtaOnly, setGtaOnly] = useState(false);
  const [sort, setSort] = useState<SortOrder>("az");
  const [showFilters, setShowFilters] = useState(false);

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

  const streamerCount = players.filter(
    (p) => p.badges.includes("streamer") && p.chaines.length > 0,
  ).length;
  // Vue « En live » : recherche, plateforme et « Live sur GTA V ».
  const visibleLives = useMemo(
    () =>
      lives.filter(
        ({ player, channel, status }) =>
          matchesSearch(player.pseudo, query) &&
          (platformFilter === "all" || channel.platform === platformFilter) &&
          (!gtaOnly || isGta5(status.gameName)),
      ),
    [lives, query, platformFilter, gtaOnly],
  );

  // « Live sur GTA V » n'a de sens que dans la vue « En live ».
  const gtaActive = view === "live" && gtaOnly;
  const activeFilterCount =
    (platformFilter !== "all" ? 1 : 0) + (gtaActive ? 1 : 0);

  const filtered = useMemo(() => {
    const result = players.filter((p) => {
      if (!p.badges.includes("streamer") || p.chaines.length === 0)
        return false;
      const matchSearch = matchesSearch(p.pseudo, query);
      const matchPlatform =
        platformFilter === "all" ||
        p.chaines.some((c) => c.platform === platformFilter);
      return matchSearch && matchPlatform;
    });
    result.sort((a, b) =>
      sort === "az"
        ? a.pseudo.localeCompare(b.pseudo, "fr")
        : b.characterCount - a.characterCount ||
          a.pseudo.localeCompare(b.pseudo, "fr"),
    );
    return result;
  }, [players, query, platformFilter, sort]);

  const resetFilters = () => {
    setPlatformFilter("all");
    setGtaOnly(false);
  };

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1
          className={cn(
            anton.className,
            "m-0 text-[clamp(48px,10vw,80px)] uppercase leading-[0.95] text-[#F4EEFF]",
          )}
        >
          Joueurs
        </h1>
        <p className="mt-2 text-[15px] text-[#B9ABCF]">
          {streamerCount} streamer{streamerCount > 1 ? "s" : ""}
          {lives.length > 0 && (
            <span className="text-[#FF8A8E]">
              {" "}
              · <span aria-hidden>●</span> {lives.length} en live maintenant
            </span>
          )}
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Affichage des joueurs"
        className="-mt-4 flex w-fit gap-1 rounded-lg border border-[#3B2F4D] bg-[#1F172B] p-1"
      >
        {(
          [
            ["live", `En live${loaded ? ` (${lives.length})` : ""}`],
            ["tous", "Tous les joueurs"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={cn(
              "min-h-9 rounded-md px-3.5 text-[13px] font-semibold",
              view === key
                ? "bg-[#F4EEFF] text-[#130D1A]"
                : "text-[#D6CBE6] hover:text-[#F4EEFF]",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-55 flex-1">
            <span className="sr-only">Rechercher un joueur par pseudo</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un pseudo…"
              className="h-11 w-full rounded-lg border border-[#3B2F4D] bg-[#1F172B] px-3.5 text-[14px] text-[#F4EEFF] placeholder:text-[#9486AB] focus:border-[#4D3F63] focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3.5 text-[14px] font-semibold",
              activeFilterCount > 0
                ? "border-[#F4EEFF] text-[#F4EEFF]"
                : "border-[#3B2F4D] text-[#D6CBE6] hover:border-[#4D3F63]",
            )}
          >
            Filtres
            {activeFilterCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F4EEFF] px-1 text-[11px] font-bold text-[#130D1A]">
                {activeFilterCount}
              </span>
            )}
          </button>

          {view === "tous" && (
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOrder)}
              aria-label="Trier les joueurs"
              className="h-11 rounded-lg border border-[#3B2F4D] bg-[#1F172B] px-3 text-[14px] text-[#F4EEFF] focus:border-[#4D3F63] focus:outline-none"
            >
              <option value="az">A → Z</option>
              <option value="persos">Nombre de persos</option>
            </select>
          )}
        </div>

        {showFilters && (
          <div className="flex flex-wrap gap-2 rounded-[10px] border border-[#3B2F4D] bg-[#1F172B] p-3.5">
            {(["twitch", "kick"] as const).map((p) => {
              const selected = platformFilter === p;
              const Icon = p === "kick" ? KickIcon : TwitchIcon;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlatformFilter(selected ? "all" : p)}
                  aria-pressed={selected}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold capitalize",
                    selected
                      ? "border-transparent text-[#130D1A]"
                      : "border-[#4D3F63] text-[#D6CBE6] hover:border-[#9486AB]",
                  )}
                  style={
                    selected ? { background: PLATFORM_RING[p] } : undefined
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  {p}
                </button>
              );
            })}
            {view === "live" && (
              <button
                type="button"
                onClick={() => setGtaOnly((v) => !v)}
                aria-pressed={gtaOnly}
                title="Ne garder que les lives sur Grand Theft Auto V"
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold",
                  gtaOnly
                    ? "border-transparent bg-[#F4EEFF] text-[#130D1A]"
                    : "border-[#4D3F63] text-[#D6CBE6] hover:border-[#9486AB]",
                )}
              >
                Live sur GTA V
              </button>
            )}
          </div>
        )}

        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            {platformFilter !== "all" && (
              <FilterChip
                label={platformFilter}
                onRemove={() => setPlatformFilter("all")}
              />
            )}
            {gtaActive && (
              <FilterChip
                label="Live sur GTA V"
                onRemove={() => setGtaOnly(false)}
              />
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="text-[#9486AB] underline-offset-2 hover:text-[#F4EEFF] hover:underline"
            >
              Tout effacer
            </button>
          </div>
        )}
      </div>

      {view === "live" ? (
        visibleLives.length > 0 ? (
          <LiveSection lives={visibleLives} />
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[#4D3F63] p-8 text-center text-[#B9ABCF]">
            <p className="m-0">
              {!loaded
                ? "Chargement des lives…"
                : lives.length > 0
                  ? "Aucun live ne correspond à ces filtres."
                  : "Personne n’est en live sur Flashback pour l’instant."}
            </p>
            {loaded && (
              <button
                type="button"
                onClick={() => setView("tous")}
                className="inline-flex min-h-9 items-center rounded-full border border-[#4D3F63] px-3.5 text-[13px] font-semibold text-[#D6CBE6] hover:border-[#9486AB] hover:text-[#F4EEFF]"
              >
                Voir tous les joueurs
              </button>
            )}
          </div>
        )
      ) : (
        <section aria-label="Tous les joueurs">
          {filtered.length === 0 ? (
            <p className="m-0 rounded-xl border border-dashed border-[#4D3F63] p-8 text-center text-[#B9ABCF]">
              {query
                ? `Aucun joueur ne correspond à "${query}".`
                : "Aucun joueur pour l’instant."}
            </p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
              {filtered.map((p) => (
                <PlayerGridCard key={p.id} player={p} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function FilterChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="flex items-center gap-1 rounded-full border border-[#4D3F63] bg-[#251C33] px-2.5 py-1 text-[#D6CBE6]">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Retirer le filtre ${label}`}
        className="text-[#9486AB] hover:text-[#F4EEFF]"
      >
        ×
      </button>
    </span>
  );
}

function PlayerGridCard({ player }: { player: PlayerListItem }) {
  const primaryPlatform = player.chaines[0]?.platform ?? null;
  const ringColor = primaryPlatform
    ? PLATFORM_RING[primaryPlatform]
    : "#4D3F63";
  const platforms = [
    ...new Set(
      player.chaines
        .map((c) => c.platform)
        .filter((p): p is StreamPlatform => p !== null),
    ),
  ];

  return (
    <Link
      href={`/joueurs/${player.id}`}
      className="flex min-h-11 items-center gap-3 rounded-[10px] border border-[#3B2F4D] bg-[#1F172B] p-3.5 hover:border-[#4D3F63]"
    >
      <span
        aria-hidden
        className="relative flex h-12 w-12 flex-none items-center justify-center overflow-hidden rounded-full bg-[#332845] text-[14px] font-bold text-[#F4EEFF] ring-2"
        style={{ "--tw-ring-color": ringColor } as CSSProperties}
      >
        {player.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cloudinaryUrl(player.imageUrl, "w_96,h_96,c_fill,g_face")}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          initials(player.pseudo)
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[15px] font-semibold text-[#F4EEFF]">
          {player.pseudo}
        </span>
        <span className="text-[13px] text-[#B9ABCF]">
          {player.characterCount} perso{player.characterCount > 1 ? "s" : ""}
        </span>
      </span>
      {platforms.length > 0 && (
        <span className="ml-auto flex flex-none items-center gap-1">
          {platforms.map((p) => {
            const Icon = p === "kick" ? KickIcon : TwitchIcon;
            return <Icon key={p} className="h-4 w-4 flex-none" aria-hidden />;
          })}
        </span>
      )}
    </Link>
  );
}
