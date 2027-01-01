"use client";

import { CLIP_PLATFORM_LABEL, type LoreClip } from "@/lib/lore";
import { cn } from "@/lib/utils";
import { ExternalLink, Play } from "lucide-react";
import { useState } from "react";

/** Rangée de clips à faire défiler ; un clic lit le clip sur place (YouTube, Twitch). */
export default function ClipRow({ clips, color }: { clips: LoreClip[]; color: string }) {
  if (clips.length === 0) return null;
  return (
    <div>
      <div
        data-no-swipe
        className="-mx-1 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-1 pb-2"
        style={{ "--c": color } as React.CSSProperties}
      >
        {clips.map((c, i) => (
          <ClipCard key={`${c.url}-${i}`} clip={c} index={i} />
        ))}
      </div>
    </div>
  );
}

function ClipCard({ clip, index }: { clip: LoreClip; index: number }) {
  const [playing, setPlaying] = useState(false);
  const label = clip.titre ?? clip.autoTitle ?? `Clip ${index + 1}`;
  const canEmbed = !!clip.embedId;

  const src =
    clip.platform === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${clip.embedId}?autoplay=1`
      : clip.platform === "twitch"
        ? `https://clips.twitch.tv/embed?clip=${clip.embedId}&parent=${
            typeof window === "undefined" ? "" : window.location.hostname
          }&autoplay=true`
        : null;

  return (
    <div className="w-[min(85vw,28rem)] flex-none snap-start overflow-hidden rounded-md bg-panel">
      <div className="relative aspect-video">
        {playing && src ? (
          <iframe
            src={src}
            title={label}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => (canEmbed ? setPlaying(true) : window.open(clip.url, "_blank", "noopener,noreferrer"))}
            aria-label={canEmbed ? `Lire : ${label}` : `Ouvrir : ${label}`}
            className="group absolute inset-0 flex items-center justify-center cursor-pointer bg-raise"
          >
            {clip.thumbnail && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={clip.thumbnail} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            )}
            <span
              className={cn(
                "relative flex h-14 w-14 items-center justify-center rounded-full bg-violet text-white transition-transform group-hover:scale-110",
              )}
            >
              {canEmbed ? <Play className="h-6 w-6 translate-x-0.5 fill-current" /> : <ExternalLink className="h-6 w-6" />}
            </span>
          </button>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 px-4 py-3 text-[15px] text-soft">
        <b className="min-w-0 truncate font-bold text-foreground">{label}</b>
        <a
          href={clip.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-none font-semibold underline underline-offset-4 hover:text-white"
          title="Ouvrir sur la plateforme"
        >
          {CLIP_PLATFORM_LABEL[clip.platform]}
        </a>
      </div>
    </div>
  );
}
