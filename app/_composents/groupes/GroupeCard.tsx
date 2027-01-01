import { FALLBACK_COLOR } from "@/app/_composents/v3/ui";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { textOn } from "@/lib/color";
import type { Groupe } from "@/lib/db";
import { GROUPE_STATUT_LABEL, GROUPE_TYPE_META, groupeHref } from "@/lib/groupe-types";
import Link from "next/link";

/** Carte d'un groupe : aplat de sa couleur, nom en affiche, photo d'équipe ou logo dessous. */
export default function GroupeCard({
  groupe,
  categorie,
}: {
  groupe: Groupe;
  categorie?: string | null;
}) {
  const color = groupe.color ?? FALLBACK_COLOR;
  const members = groupe.membersCount ?? 0;
  const kind =
    categorie || (groupe.statut && GROUPE_STATUT_LABEL[groupe.statut]) || GROUPE_TYPE_META[groupe.type].label;
  const photo = groupe.photoUrl;
  const logo = groupe.imageUrl;

  return (
    <Link
      href={groupeHref(groupe)}
      className="group flex min-h-56 min-w-0 flex-col overflow-hidden rounded-md no-underline sm:min-h-67"
      style={{ background: color, color: textOn(color) }}
    >
      <span className="flex flex-col gap-1 px-3.5 pb-3 pt-3.5 sm:px-5 sm:pt-4">
        <span className="display line-clamp-3 wrap-break-word text-[24px] leading-[1.05] sm:text-[34px]">{groupe.nom}</span>
        <span className="text-[14px] font-semibold sm:text-[15px]">
          {groupe.dissous ? `Dissous, ${kind.toLowerCase()}` : kind}, {members} membre{members > 1 ? "s" : ""}
        </span>
      </span>
      {photo ? (
        <span className="relative mt-auto block h-28 overflow-hidden sm:h-37">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloudinaryUrl(photo, "w_600,h_320,c_fill,g_faces,q_auto")}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.04]"
          />
        </span>
      ) : logo ? (
        <span className="mt-auto flex h-28 items-end justify-end px-3.5 pb-3.5 sm:h-37 sm:px-5 sm:pb-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloudinaryUrl(logo, "w_320,h_320,c_fit,q_auto")}
            alt=""
            loading="lazy"
            className="max-h-full max-w-[70%] rounded-md object-contain transition-transform duration-300 motion-safe:group-hover:scale-[1.04]"
          />
        </span>
      ) : (
        <span aria-hidden className="mt-auto overflow-hidden px-3.5 text-right font-display text-[110px] uppercase leading-[0.8] opacity-20 sm:px-5 sm:text-[140px]">
          {groupe.nom.replace(/^((les|los|le|la)\s+|l['’])/i, "").slice(0, 2)}
        </span>
      )}
    </Link>
  );
}
