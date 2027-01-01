import type { ActeurLink } from "@/lib/character-page";
import { cn } from "@/lib/utils";
import { Users } from "lucide-react";
import Link from "next/link";

/**
 * Sélecteur d'acteur : affiché seulement si le personnage a plusieurs fiches
 * (une par joueur). Chaque bouton ouvre la fiche du joueur correspondant.
 */
export default function ActeurSwitch({ acteurs }: { acteurs: ActeurLink[] }) {
  if (acteurs.length < 2) return null;

  return (
    <nav
      aria-label="Acteurs du personnage"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-[#3B2F4D] bg-[#1F172B] px-3 py-2.5"
    >
      <span className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.06em] text-[#B9ABCF]">
        <Users className="h-3.5 w-3.5" aria-hidden />
        Joué par
      </span>
      {acteurs.map((a) =>
        a.current ? (
          <span
            key={a.id}
            aria-current="page"
            className="rounded-md bg-[#7C3AED] px-3 py-1 text-[13px] font-semibold text-white"
          >
            {a.pseudo}
          </span>
        ) : (
          <Link
            key={a.id}
            href={`/personnages/${a.id}`}
            className={cn(
              "rounded-md border border-[#4D3F63] px-3 py-1 text-[13px] font-medium text-[#DFD6EC]",
              "hover:border-[#7C3AED] hover:text-white",
            )}
          >
            {a.pseudo}
          </Link>
        ),
      )}
    </nav>
  );
}
