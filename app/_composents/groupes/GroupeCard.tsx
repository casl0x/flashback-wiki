import { textOn } from "@/app/_composents/characters/CharacterHero";
import { cloudinaryUrl } from "@/lib/cloudinary";
import type { Groupe } from "@/lib/db";
import { anton } from "@/lib/fonts";
import {
  GROUPE_STATUT_LABEL,
  GROUPE_TYPE_META,
  groupeHref,
} from "@/lib/groupe-types";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";

/** Carte d'un groupe : même format que celle d'un personnage, avec le logo (ou la photo d'équipe) en couverture. */
export default function GroupeCard({
  groupe,
  categorie,
}: {
  groupe: Groupe;
  categorie?: string | null;
}) {
  const accent = groupe.color ?? "#2F6FEB";
  const members = groupe.membersCount ?? 0;

  return (
    <Link
      href={groupeHref(groupe)}
      className="group relative flex h-60 flex-col overflow-hidden rounded-md border"
    >
      <div className="absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-2">
        {groupe.statut && (
          <span
            className="rounded-sm px-2 py-0.5 text-xs font-medium"
            style={{ background: accent, color: textOn(accent) }}
          >
            {GROUPE_STATUT_LABEL[groupe.statut]}
          </span>
        )}
        {groupe.dissous && (
          <span className="ml-auto rounded-sm bg-black/75 px-2 py-0.5 text-xs font-medium text-white">
            Dissous
          </span>
        )}
      </div>

      {/* Le logo est montré en entier : une copie floutée remplit le reste de la couverture. */}
      <div
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{ background: `${accent}18` }}
      >
        {groupe.imageUrl ? (
          <>
            <Image
              src={cloudinaryUrl(groupe.imageUrl, "w_60,h_60,c_fill")}
              alt=""
              aria-hidden
              fill
              unoptimized
              sizes="60px"
              className="scale-125 object-cover opacity-60 blur-xl"
            />
            <Image
              src={cloudinaryUrl(groupe.imageUrl, "w_400,h_400,c_fit,q_auto")}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 640px) 50vw, 220px"
              className="object-contain transition-transform duration-200 group-hover:scale-105"
            />
          </>
        ) : groupe.photoUrl ? (
          <Image
            src={cloudinaryUrl(groupe.photoUrl, "w_480,h_400,c_fill,g_faces,q_auto")}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 640px) 50vw, 220px"
            className="object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <span
            className={cn(
              anton.className,
              "flex h-full w-full items-center justify-center text-5xl",
            )}
            style={{ color: accent }}
          >
            {groupe.nom.slice(0, 2).toUpperCase()}
          </span>
        )}
      </div>

      <div
        className="flex flex-none flex-col bg-background p-2 pt-3 font-sans text-white"
        style={{ borderTop: `2px solid ${accent}` }}
      >
        <p
          className="mb-1 line-clamp-2 text-base/5 uppercase tracking-wide group-hover:underline"
          title={groupe.nom}
        >
          {groupe.nom}
        </p>
        <span className="line-clamp-2 text-xs text-white/90">
          {categorie || GROUPE_TYPE_META[groupe.type].label} · {members} membre
          {members > 1 ? "s" : ""}
        </span>
      </div>
    </Link>
  );
}
