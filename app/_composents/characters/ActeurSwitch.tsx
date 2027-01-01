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
      className="flex flex-wrap items-center gap-2 rounded-md bg-panel px-4 py-3"
    >
      <span className="flex items-center gap-1.5 mr-1 text-[16px] font-semibold">
        <Users className="h-5 w-5" aria-hidden />
        Joué par
      </span>
      {acteurs.map((a) =>
        a.current ? (
          <span
            key={a.id}
            aria-current="page"
            className="inline-flex min-h-11 items-center rounded-md bg-lilac px-4 font-bold text-ink"
          >
            {a.pseudo}
          </span>
        ) : (
          <Link
            key={a.id}
            href={`/personnages/${a.id}`}
            className={cn(
              "inline-flex min-h-11 items-center rounded-md bg-ink px-4 font-bold text-foreground no-underline hover:bg-raise",
            )}
          >
            {a.pseudo}
          </Link>
        ),
      )}
    </nav>
  );
}
