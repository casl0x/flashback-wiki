"use client";

import { textOn } from "@/lib/color";
import { cloudinaryUrl } from "@/lib/cloudinary";
import type { Character, Groupe } from "@/lib/db";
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
  "relative flex h-9 w-9 flex-none items-center justify-center overflow-hidden border-2 font-display text-[13px] sm:h-11 sm:w-11 sm:text-[16px]";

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
        "flex min-w-0 cursor-pointer flex-col gap-3 rounded-md p-4 text-left transition-colors sm:gap-4 sm:p-6",
        selected ? "bg-lilac text-ink" : "bg-panel text-foreground hover:bg-raise",
      )}
    >
      <span className="flex w-full flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
        <span className="display text-[clamp(27px,5.4vw,64px)] leading-none">{title}</span>
        <span className="display text-[20px] leading-none sm:text-[34px]">{count}</span>
      </span>
      <span className="flex w-full flex-wrap items-center gap-x-3.5 gap-y-2">
        <span
          aria-hidden
          className={cn(
            "flex flex-none -space-x-2",
            selected ? "[&>span]:border-lilac" : "[&>span]:border-panel",
          )}
        >
          {children}
        </span>
        <span className="hidden text-[15px] font-medium md:block">{description}</span>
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
                style={getAvatarStyle(c.version?.color || "#7A6A93")}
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
          const accent = g.color ?? "#7C3AED";
          return (
            <span
              key={g.id}
              className={cn(thumbCls, "rounded-md", g.imageUrl && "bg-ink")}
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
