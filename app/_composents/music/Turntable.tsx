"use client";

import { FALLBACK_COLOR } from "@/app/_composents/v3/ui";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import { textOn } from "@/lib/color";
import { PLATFORM_STYLE } from "@/lib/media-embed";
import type { MusicItem } from "@/lib/music";
import { cn } from "@/lib/utils";
import { Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { Fragment, type CSSProperties, type RefObject } from "react";
import type { MusicPlayerState } from "./useMusicPlayer";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Art({ track, className }: { track: MusicItem; className?: string }) {
  return track.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cloudinaryUrl(track.imageUrl, "w_640,h_640,c_fill,g_auto,q_auto")}
      alt=""
      className={cn("h-full w-full object-cover", className)}
    />
  ) : (
    <span className="flex h-full w-full items-center justify-center font-display text-[clamp(28px,6vw,84px)] text-ink">
      {initials(track.characters[0]?.nom ?? track.titre)}
    </span>
  );
}

const round =
  "inline-flex flex-none cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40";

/** La platine : pochette, disque qui tourne pendant la lecture, et commandes. */
export function Turntable({
  track,
  next,
  player,
  hostRef,
}: {
  track: MusicItem;
  next: MusicItem | null;
  player: MusicPlayerState;
  hostRef: RefObject<HTMLDivElement | null>;
}) {
  const color = track.color || FALLBACK_COLOR;
  const fg = textOn(color);
  const { playing, mounted, position, duration, volume, muted, shuffle, repeat, error } = player;
  const ratio = duration ? Math.min(1, position / duration) : 0;
  const bar = (pct: number) => ({ "--fill": `${pct}%` }) as CSSProperties;

  return (
    <section
      aria-label="Lecteur"
      className="platine flex flex-wrap items-center overflow-hidden rounded-md"
      style={{ background: color, color: fg, "--on": fg } as CSSProperties}
    >
      <div className="min-w-0 flex-[1.25_1_320px] p-4 sm:p-10">
        <div className="relative mx-auto aspect-[660/420] w-full max-w-165">
          <div key={track.key} className="vinyl-out absolute left-[36.06%] top-[2.38%] aspect-square w-[60.6%]">
            <div className="vinyl absolute inset-0 rounded-full" data-playing={playing || undefined}>
              <span aria-hidden className="absolute inset-[13%] rounded-full border-2 border-line" />
              <span
                className="absolute inset-[30%] overflow-hidden rounded-full border-5 border-foreground"
                style={{ background: color }}
              >
                <Art track={track} />
              </span>
              <span
                aria-hidden
                className="absolute left-1/2 top-[4%] -ml-[3px] h-[18%] w-1.5 rounded-sm"
                style={{ background: color }}
              />
            </div>
          </div>
          {/* La vidéo ou le lecteur de la plateforme prend la place de la pochette une fois lancé. */}
          <div className="absolute left-0 top-[8.3%] aspect-square w-[53%] overflow-hidden rounded-md bg-ink max-sm:top-0 max-sm:w-[62%]">
            <div
              ref={hostRef}
              className="absolute inset-0 [&>div]:h-full [&_iframe]:h-full [&_iframe]:w-full [&_iframe]:border-0"
            />
            {!mounted && (
              <div className="absolute inset-0" style={{ background: color }}>
                <span aria-hidden className="absolute inset-0 border-8 border-ink" />
                <div className="absolute inset-2 overflow-hidden">
                  <Art track={track} />
                </div>
              </div>
            )}
          </div>
          <svg aria-hidden viewBox="0 0 660 420" className="pointer-events-none absolute inset-0 h-full w-full">
            <g
              className="motion-safe:transition-transform motion-safe:duration-600"
              style={{ transform: `rotate(${playing ? 12 + ratio * 14 : 0}deg)`, transformOrigin: "622px 58px" }}
            >
              <path d="M622 22v216" stroke="#F4EEFF" strokeWidth="9" strokeLinecap="round" />
              <rect x="606" y="10" width="32" height="30" rx="4" fill="#130D1A" />
              <path d="M609 232h26v40l-13 10-13-10z" fill="#F4EEFF" stroke="#130D1A" strokeWidth="3" />
            </g>
            <circle cx="622" cy="58" r="25" fill="#130D1A" />
            <circle cx="622" cy="58" r="10" fill="#F4EEFF" />
          </svg>
        </div>
      </div>

      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4 p-4 pb-6 sm:p-10">
        <h2 aria-live="polite" className="display m-0 wrap-break-word text-[clamp(34px,3.6vw,52px)]">
          {track.titre}
        </h2>
        <p className="m-0 text-[18px] font-semibold">
          <Credits track={track} />
        </p>
        <div>
          <input
            type="range"
            className="barre"
            aria-label="Avancement du son"
            aria-valuetext={`${clock(position)} sur ${clock(duration)}`}
            min={0}
            max={Math.max(1, Math.floor(duration))}
            value={Math.floor(position)}
            disabled={!duration}
            onChange={(e) => player.seek(Number(e.target.value))}
            style={bar(ratio * 100)}
          />
          <div className="flex justify-between text-[15px] font-semibold">
            <span>{clock(position)}</span>
            <span>{duration ? clock(duration) : PLATFORM_STYLE[track.platform].label}</span>
          </div>
        </div>
        <div role="group" aria-label="Commandes du lecteur" className="mx-auto flex w-full max-w-100 items-center justify-between">
          <Toggle on={shuffle} label="Lecture aléatoire" onClick={player.toggleShuffle}>
            <Shuffle className="h-6 w-6" aria-hidden />
          </Toggle>
          <button type="button" aria-label="Son précédent" onClick={player.previous} className={cn(round, "h-13 w-13")}>
            <SkipBack className="h-7 w-7 fill-current" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={playing ? "Pause" : "Lecture"}
            onClick={player.toggle}
            className={cn(round, "h-19 w-19 bg-ink text-foreground hover:bg-raise")}
          >
            {playing ? (
              <Pause className="h-8 w-8 fill-current" aria-hidden />
            ) : (
              <Play className="ml-1 h-8 w-8 fill-current" aria-hidden />
            )}
          </button>
          <button type="button" aria-label="Son suivant" onClick={player.next} className={cn(round, "h-13 w-13")}>
            <SkipForward className="h-7 w-7 fill-current" aria-hidden />
          </button>
          <Toggle on={repeat} label="Répéter ce son" onClick={player.toggleRepeat}>
            <Repeat className="h-6 w-6" aria-hidden />
          </Toggle>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <span className="min-w-0 truncate text-[15px] font-semibold">
            {repeat ? "Ce son se répète" : next ? `À suivre : ${next.titre}` : ""}
          </span>
          {track.platform !== "spotify" && (
            <span className="flex flex-[0_1_190px] items-center gap-1.5">
              <button
                type="button"
                aria-label="Couper le son"
                aria-pressed={muted}
                onClick={player.toggleMute}
                className={cn(round, "h-11 w-11")}
              >
                {muted ? <VolumeX className="h-6 w-6" aria-hidden /> : <Volume2 className="h-6 w-6" aria-hidden />}
              </button>
              <input
                type="range"
                className="barre"
                aria-label="Volume"
                min={0}
                max={100}
                value={muted ? 0 : volume}
                onChange={(e) => player.setVolume(Number(e.target.value))}
                style={bar(muted ? 0 : volume)}
              />
            </span>
          )}
        </div>
        {error && (
          <p role="alert" className="m-0 rounded-md bg-ink px-4 py-3 text-[16px] text-foreground">
            Ce son ne se lit pas ici.{" "}
            <a href={track.url} target="_blank" rel="noopener noreferrer" className="text-lilac underline underline-offset-4">
              L&apos;ouvrir sur {PLATFORM_STYLE[track.platform].label === "Lien" ? "son site" : PLATFORM_STYLE[track.platform].label}
            </a>
          </p>
        )}
      </div>
    </section>
  );
}

function Toggle({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={cn(round, "h-13 w-13", on && "bg-ink text-foreground")}
    >
      {children}
    </button>
  );
}

/** « Lyra, pour Nina Vance » : les persos et les joueurs mènent à leur fiche. */
function Credits({ track }: { track: MusicItem }) {
  const link = "text-inherit underline decoration-2 underline-offset-4";
  const join = (i: number, n: number) => (i === 0 ? "" : i === n - 1 ? " et " : ", ");
  return (
    <>
      {track.artiste && `${track.artiste}, `}
      {track.characters.length > 0 && "pour "}
      {track.characters.map((c, i) => (
        <Fragment key={c.id}>
          {join(i, track.characters.length)}
          <Link href={`/personnages/${c.id}`} className={link}>
            {c.nom}
          </Link>
        </Fragment>
      ))}
      <span className="mt-1 block text-[16px] font-normal">
        {track.players.length > 1 ? "Joueurs : " : "Joueur : "}
        {track.players.map((p, i) => (
          <Fragment key={p.id}>
            {join(i, track.players.length)}
            <Link href={`/joueurs/${p.id}`} className={link}>
              {p.pseudo}
            </Link>
          </Fragment>
        ))}
      </span>
    </>
  );
}
