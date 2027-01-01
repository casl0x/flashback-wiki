"use client";

import { PLATFORM_STYLE, detectSoundPlatform, soundEmbed } from "@/lib/media-embed";
import type { SoundCharacter } from "@/lib/sound-feats";
import { cn } from "@/lib/utils";
import { Play, Square } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";

export type SoundListItem = {
  id: string;
  titre: string;
  artiste: string | null;
  url: string;
  platform: ReturnType<typeof detectSoundPlatform>;
  /** Persos associés : affichés sous le titre (utile hors fiche perso). */
  characters?: SoundCharacter[];
  feats?: SoundCharacter[];
  /** Perso principal, si le son est affiché chez un perso en feat (badge FEAT). */
  main?: SoundCharacter | null;
};

function CharacterLinks({ list }: { list: SoundCharacter[] }) {
  return list.map((c, i) => (
    <Fragment key={c.id}>
      {i > 0 && ", "}
      <Link href={`/personnages/${c.id}`} className="hover:text-[#F4EEFF] hover:underline">
        {c.nom}
      </Link>
    </Fragment>
  ));
}

/** Liste de sons ; ▶ ouvre le lecteur de la plateforme sous la ligne (un à la fois par liste). */
export default function SoundList({ sounds, limit }: { sounds: SoundListItem[]; limit?: number }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const shown = limit && !all ? sounds.slice(0, limit) : sounds;

  return (
    <>
    <ol className="m-0 list-none p-0">
      {shown.map((s) => {
        const style = PLATFORM_STYLE[s.platform];
        const embed = soundEmbed(s.url, s.platform);
        const characters = s.characters ?? [];
        const feats = s.feats ?? [];
        const owners = s.main ? [s.main] : characters;
        const open = playing === s.id && embed !== null;

        return (
          <li
            key={s.id}
            className={cn(
              "flex flex-col border-b border-line",
              open && "rounded-md border-transparent bg-panel px-3",
            )}
          >
            <div className="flex items-center gap-3 py-3">
              {embed ? (
                <button
                  type="button"
                  onClick={() => setPlaying(open ? null : s.id)}
                  aria-pressed={open}
                  aria-label={`${open ? "Fermer le lecteur de" : "Écouter"} ${s.titre}`}
                  className={cn(
                    "flex h-11 w-11 flex-none items-center justify-center cursor-pointer rounded-full transition-colors",
                    open ? "bg-foreground text-ink" : "bg-violet text-white hover:bg-[#6D28D9]",
                  )}
                >
                  {open ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
                </button>
              ) : (
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Écouter ${s.titre} (nouvel onglet)`}
                  className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-violet text-white hover:bg-[#6D28D9]"
                >
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                </a>
              )}

              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2">
                  <span className="line-clamp-2 text-[16px] font-bold leading-tight">{s.titre}</span>
                  {s.main && (
                    <span className="flex-none rounded-sm bg-raise px-1.5 text-[13px] font-bold text-lilac">
                      feat.
                    </span>
                  )}
                </span>
                {(s.artiste || owners.length > 0 || feats.length > 0) && (
                  <span className="text-[15px] wrap-break-word text-soft">
                    {s.artiste}
                    {s.artiste && (owners.length > 0 || feats.length > 0) && " · "}
                    {s.main && "Son de "}
                    <CharacterLinks list={owners} />
                    {feats.length > 0 && (
                      <>
                        {owners.length > 0 && " "}
                        feat. <CharacterLinks list={feats} />
                      </>
                    )}
                  </span>
                )}
              </span>

              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Ouvrir ${s.titre} sur ${style.label}`}
                className="inline-flex min-h-9 flex-none items-center text-[14px] font-semibold text-soft underline underline-offset-4 hover:text-white"
              >
                {style.label}
              </a>
            </div>

            {open && embed && (
              <div className="pb-3">
                <iframe
                  src={embed.src}
                  title={`Lecteur ${style.label} : ${s.titre}`}
                  loading="lazy"
                  allow="autoplay; encrypted-media; clipboard-write; picture-in-picture"
                  allowFullScreen
                  className={cn(
                    "block w-full rounded-lg border-0 bg-[#0B0710]",
                    embed.height === "video" && "aspect-video",
                  )}
                  style={embed.height === "video" ? undefined : { height: embed.height }}
                />
              </div>
            )}
          </li>
        );
      })}
    </ol>
    {shown.length < sounds.length && (
      <button
        type="button"
        onClick={() => setAll(true)}
        className="mt-3 min-h-11 cursor-pointer font-semibold text-lilac underline underline-offset-4 hover:text-white"
      >
        Voir les {sounds.length} sons
      </button>
    )}
    </>
  );
}
