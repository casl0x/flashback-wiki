"use client";

import { PlayerBadges } from "@/app/_composents/admin/PlayerBadges";
import { FavoriteButton } from "@/app/_composents/user/FavoriteButton";
import { Portrait, VersionTag, posterSize } from "@/app/_composents/v3/ui";
import { cloudinaryUrl, type PlayerPageData } from "@/lib/player-page";
import { RESEAUX_OPTIONS } from "@/lib/reseaux";
import { cn } from "@/lib/utils";
import { versionRank } from "@/lib/version-rank";
import { Play } from "lucide-react";
import Link from "next/link";
import { livePreview, liveStatusFor, useLiveStatus } from "./useLiveStatus";

const PLATFORM = { twitch: "Twitch", kick: "Kick" } as const;

const outline =
  "inline-flex min-h-12 items-center rounded-md border-2 border-white px-5 text-[16px] font-bold text-white no-underline hover:bg-white hover:text-ink";

/** En-tête de la fiche joueur : pseudo en affiche, et son live (ou son perso principal) à droite. */
export default function PlayerHero({ p }: { p: PlayerPageData }) {
  const { twitch, kick } = useLiveStatus();
  const channel = p.chaines.find((c) => liveStatusFor(c.platform, c.username, twitch, kick)?.isLive) ?? null;
  const status = channel ? liveStatusFor(channel.platform, channel.username, twitch, kick) : null;
  const first = p.rows
    .map((r) => r.version)
    .filter((v) => v !== null)
    .sort((a, b) => versionRank(a.id) - versionRank(b.id))[0];
  const links = [
    ...p.chaines.map((c) => ({ href: c.url, label: c.platform ? PLATFORM[c.platform] : "Chaîne" })),
    ...RESEAUX_OPTIONS.filter((r) => p.reseaux[r.key]).map((r) => ({ href: p.reseaux[r.key], label: r.label })),
  ];
  const summary = [
    `${p.characterCount} personnage${p.characterCount > 1 ? "s" : ""}`,
    p.tracks.length > 0 && `${p.tracks.length} son${p.tracks.length > 1 ? "s" : ""}`,
    first && `sur Flashback depuis la ${first.id}`,
  ].filter(Boolean);
  const cast = p.bannerCharacters.slice(0, 3);

  return (
    <section aria-label="En-tête du joueur" className="bg-violet text-white">
      <div className="wrap-v3 grid grid-cols-1 items-center gap-x-12 gap-y-8 py-8 lg:min-h-118 lg:grid-cols-2 lg:py-10">
        <div className="flex min-w-0 flex-col items-start gap-5">
          {p.imageUrl && <Portrait nom={p.pseudo} imageUrl={p.imageUrl} size={84} round />}
          <h1 className="poster-title m-0 max-w-full" style={posterSize(p.pseudo, 250, 0.4)}>
            {p.pseudo}
          </h1>
          <p className="m-0 text-[18px] font-semibold sm:text-[20px]">{summary.join(", ")}</p>
          {p.badges.length > 0 && <PlayerBadges badges={p.badges} size="md" />}
          <div className="flex flex-wrap gap-2.5">
            {links.map((l, i) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(outline, i === 0 && "bg-white text-ink hover:bg-lilac")}
              >
                {l.label}
              </a>
            ))}
            <FavoriteButton kind="PLAYER" targetId={p.id} />
          </div>
        </div>

        {channel && status ? (
          <a
            href={channel.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Regarder le live de ${p.pseudo}`}
            className="group relative block aspect-video w-full overflow-hidden rounded-md bg-ink"
          >
            {status.thumbnailUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={livePreview(status.thumbnailUrl, 1280)} alt="" className="absolute inset-0 h-full w-full object-cover" />
            )}
            <span className="absolute left-4 top-4 rounded-sm bg-live px-3.5 py-2 text-[16px] font-bold text-white">
              Live, {status.viewerCount.toLocaleString("fr-FR")} spectateur{status.viewerCount > 1 ? "s" : ""}
            </span>
            {status.gameName && (
              <span className="absolute bottom-4 left-4 max-w-[70%] truncate rounded-sm bg-ink px-3 py-2 text-[15px] font-semibold text-foreground">
                {status.gameName}
              </span>
            )}
            <span className="absolute bottom-4 right-4 flex h-16 w-16 items-center justify-center rounded-full bg-ink text-white transition-transform motion-safe:group-hover:scale-110">
              <Play className="h-7 w-7 translate-x-0.5 fill-current" aria-hidden />
            </span>
          </a>
        ) : cast.length > 0 ? (
          <div className="flex h-64 gap-2.5 sm:h-98">
            {cast.map((c) => (
              <Link
                key={c.id}
                href={`/personnages/${c.id}`}
                aria-label="Voir ce personnage"
                className="relative min-w-0 flex-1 overflow-hidden rounded-md"
                style={{ background: c.version?.color ?? "#CDB4FF" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cloudinaryUrl(c.imageUrl!, "w_640,h_800,c_fill,g_auto,q_auto")}
                  alt=""
                  className={cn("absolute inset-0 h-full w-full object-cover object-top", c.etatVie === "MORT" && "grayscale")}
                />
                {c.version && <VersionTag id={c.version.id} color={c.version.color} className="absolute left-2.5 top-2.5" />}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
