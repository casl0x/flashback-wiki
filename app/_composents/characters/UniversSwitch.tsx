"use client";

import { textOn } from "@/app/_composents/characters/CharacterHero";
import { cloudinaryUrl } from "@/lib/cloudinary";
import type { Character, Groupe } from "@/lib/db";
import { anton } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import Image from "next/image";
import type { ReactNode } from "react";
import { getAvatarStyle, getInitials } from "./CharacterCard";

export type Vue = "personnages" | "groupes";

const PREVIEW_COUNT = 5;

/** Les premiers éléments illustrés, complétés au besoin par ceux sans image. */
function pickPreview<T extends { imageUrl: string | null }>(items: T[]): T[] {
  return [
    ...items.filter((i) => i.imageUrl),
    ...items.filter((i) => !i.imageUrl),
  ].slice(0, PREVIEW_COUNT);
}

const thumbCls =
  "relative flex h-7 w-7 flex-none items-center justify-center overflow-hidden border-2 border-background bg-background text-[10px] font-bold sm:h-9 sm:w-9 sm:text-[12px]";

function Panel({
  title,
  count,
  description,
  selected,
  onSelect,
  children,
}: {
  title: string;
  count: number;
  description: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        "flex min-w-0 cursor-pointer flex-col gap-3 rounded-xl border-2 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9D93F5] focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:gap-4 sm:p-6",
        selected
          ? "border-[#9D93F5] bg-[#9D93F5]/10 text-[#9D93F5]"
          : "border-border text-[#8D93A0] hover:border-[#3a3d47] hover:text-[#ECECEE]",
      )}
    >
      <span className="flex w-full flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
        <span
          className={cn(
            anton.className,
            "text-[clamp(24px,6vw,52px)] uppercase leading-none",
          )}
        >
          {title}
        </span>
        <span className="text-[16px] font-bold leading-tight tabular-nums sm:text-[26px]">
          {count}
        </span>
      </span>
      <span className="flex w-full items-center gap-3">
        <span aria-hidden className="flex flex-none -space-x-2">
          {children}
        </span>
        <span className="hidden text-[14px] text-[#8D93A0] md:block">
          {description}
        </span>
      </span>
    </button>
  );
}

/** Grand switch de la page Univers : personnages ou groupes. */
export default function UniversSwitch({
  vue,
  onChange,
  characters,
  groupes,
}: {
  vue: Vue;
  onChange: (vue: Vue) => void;
  characters: Character[];
  groupes: Groupe[];
}) {
  return (
    <div role="tablist" aria-label="Vue" className="grid grid-cols-2 gap-2.5 sm:gap-4">
      <Panel
        title="Personnages"
        count={characters.length}
        description="Les fiches de chaque perso, joueur et version"
        selected={vue === "personnages"}
        onSelect={() => onChange("personnages")}
      >
        {pickPreview(characters).map((c) => (
          <span key={c.id} className={cn(thumbCls, "rounded-full")}>
            {c.imageUrl ? (
              <Image
                src={cloudinaryUrl(c.imageUrl, "w_80,h_80,c_fill,g_face")}
                alt=""
                fill
                unoptimized
                sizes="36px"
                className="object-cover"
              />
            ) : (
              <span
                className="flex h-full w-full items-center justify-center"
                style={getAvatarStyle(c.version?.color || "#64748b")}
              >
                {getInitials(c.nom)}
              </span>
            )}
          </span>
        ))}
      </Panel>
      <Panel
        title="Groupes"
        count={groupes.length}
        description="Gangs, entreprises, services publics, associations"
        selected={vue === "groupes"}
        onSelect={() => onChange("groupes")}
      >
        {pickPreview(
          groupes.map((g) => ({ ...g, isLogo: !!g.imageUrl, imageUrl: g.imageUrl ?? g.photoUrl ?? null })),
        ).map((g) => {
          const accent = g.color ?? "#2F6FEB";
          return (
            <span
              key={g.id}
              className={cn(thumbCls, "rounded-lg", g.imageUrl && "bg-muted")}
              style={
                g.imageUrl
                  ? undefined
                  : { background: accent, color: textOn(accent) }
              }
            >
              {g.imageUrl ? (
                <Image
                  src={cloudinaryUrl(g.imageUrl, g.isLogo ? "w_80,h_80,c_fit" : "w_80,h_80,c_fill,g_faces")}
                  alt=""
                  fill
                  unoptimized
                  sizes="36px"
                  className={g.isLogo ? "object-contain" : "object-cover"}
                />
              ) : (
                g.nom.slice(0, 2).toUpperCase()
              )}
            </span>
          );
        })}
      </Panel>
    </div>
  );
}
