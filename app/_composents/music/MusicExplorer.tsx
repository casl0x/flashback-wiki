"use client";

import { FilterSearch } from "@/app/_composents/v3/filters";
import { btn, FALLBACK_COLOR, Portrait } from "@/app/_composents/v3/ui";
import type { MusicItem } from "@/lib/music";
import { cn, matchesSearch } from "@/lib/utils";
import { Pause, Play, SkipForward } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Turntable } from "./Turntable";
import { useMusicPlayer } from "./useMusicPlayer";

const STEP = 48;
const et = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} et ${names.at(-1)}`;

const credit = (t: MusicItem) =>
  `${t.artiste || et(t.players.map((p) => p.pseudo))}${t.characters.length ? `, pour ${et(t.characters.map((c) => c.nom))}` : ""}`;

/** La platine en haut, puis tous les sons du wiki avec une recherche. */
export default function MusicExplorer({ tracks }: { tracks: MusicItem[] }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(STEP);
  const [deckHidden, setDeckHidden] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const player = useMusicPlayer(tracks, hostRef);
  const { current, playing } = player;

  const results = useMemo(
    () =>
      tracks.filter(
        (t) =>
          matchesSearch(t.titre, query) ||
          matchesSearch(t.artiste, query) ||
          t.players.some((p) => matchesSearch(p.pseudo, query)) ||
          t.characters.some((c) => matchesSearch(c.nom, query)),
      ),
    [tracks, query],
  );

  useEffect(() => {
    if (!deckRef.current) return;
    const seen = new IntersectionObserver(([e]) => setDeckHidden(!e.isIntersecting), { rootMargin: "-80px 0px 0px" });
    seen.observe(deckRef.current);
    return () => seen.disconnect();
  }, []);

  if (!current)
    return <p className="m-0 rounded-md bg-panel px-6 py-12 text-center text-[17px] text-soft">Aucun son sur le wiki pour l&apos;instant.</p>;

  return (
    <div className="flex flex-col gap-7">
      <div ref={deckRef}>
        <Turntable track={current} next={player.upNext} player={player} hostRef={hostRef} />
      </div>

      <div className="flex flex-col gap-3">
        <FilterSearch
          value={query}
          onValue={(v) => {
            setQuery(v);
            setLimit(STEP);
          }}
          placeholder="Un titre, un artiste, un perso, un joueur"
        />
        <p className="m-0 text-right text-[15px] text-soft" aria-live="polite">
          {results.length} son{results.length > 1 ? "s" : ""}
        </p>
      </div>

      {results.length === 0 ? (
        <p className="m-0 rounded-md bg-panel px-6 py-12 text-center text-[17px] text-soft">
          Aucun son ne correspond à « {query} ».
        </p>
      ) : (
        <ul className="m-0 grid list-none gap-x-7 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {results.slice(0, limit).map((t) => {
            const on = t.key === current.key;
            const live = on && playing;
            return (
              <li key={t.key} className="min-w-0 border-b border-line">
                <button
                  type="button"
                  onClick={() => player.select(t)}
                  aria-label={`${live ? "Mettre en pause" : "Écouter"} ${t.titre}`}
                  aria-current={on || undefined}
                  className={cn(
                    "flex min-h-21 w-full cursor-pointer items-center gap-4 px-2.5 py-3 text-left transition-colors",
                    on ? "bg-raise" : "hover:bg-panel",
                  )}
                >
                  <Portrait
                    nom={t.characters[0]?.nom ?? t.titre}
                    imageUrl={t.imageUrl}
                    color={t.color || FALLBACK_COLOR}
                    size={60}
                    round={on}
                    className={cn("rounded-sm", on && "vinyl-mini rounded-full border-4 border-deep", live && "is-playing")}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[17px] font-bold">{t.titre}</span>
                    <span className="truncate text-[15px] text-soft">{credit(t)}</span>
                  </span>
                  {live ? (
                    <Pause className="h-5 w-5 flex-none fill-current text-lilac" aria-hidden />
                  ) : (
                    <Play className="h-5 w-5 flex-none fill-current text-lilac" aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {results.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + STEP)} className={cn(btn.quiet, "self-center")}>
          Afficher plus
        </button>
      )}

      {/* Platine hors de l'écran : les commandes restent sous la main. */}
      {deckHidden && player.mounted && (
        <div className="fixed inset-x-0 bottom-0 z-40 text-ink" style={{ background: current.color || FALLBACK_COLOR }}>
          <div className="wrap-v3 flex min-h-18 items-center gap-3">
            <button
              type="button"
              onClick={() => deckRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
              className="flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col justify-center text-left"
            >
              <span className="max-w-full truncate text-[17px] font-bold">{current.titre}</span>
              <span className="max-w-full truncate text-[15px]">{credit(current)}</span>
            </button>
            <button
              type="button"
              aria-label={playing ? "Pause" : "Lecture"}
              onClick={player.toggle}
              className="flex h-12 w-12 flex-none cursor-pointer items-center justify-center rounded-full bg-ink text-foreground"
            >
              {playing ? <Pause className="h-5 w-5 fill-current" aria-hidden /> : <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />}
            </button>
            <button
              type="button"
              aria-label="Son suivant"
              onClick={player.next}
              className="flex h-12 w-12 flex-none cursor-pointer items-center justify-center"
            >
              <SkipForward className="h-6 w-6 fill-current" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
