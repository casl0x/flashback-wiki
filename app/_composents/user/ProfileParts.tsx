import { ETAT_BADGE } from "@/app/_composents/characters/etat-badge";
import type { EtatAffiche } from "@/lib/etat-vie";
import { Poster } from "@/app/_composents/v3/ui";
import Link from "next/link";

// Morceaux communs à /profil (aperçu perso) et /profil/[pseudo] (profil public).

export type ProfileCharacter = {
  id: string;
  nom: string;
  imageUrl: string | null;
  etatVie: "EN_VIE" | "MORT" | "PARTI" | "DISPARU" | "PRISON";
  /** État affiché (« Inactif » si en vie hors version en cours) ; à défaut, etatVie. */
  etat?: EtatAffiche;
  version: { id: string; color: string } | null;
};

/** Étiquette sombre, posée sur l'aplat de couleur de l'en-tête. */
export function ProfilePill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex min-h-8 items-center rounded-sm bg-ink px-2.5 text-[14px] font-bold text-foreground">
      {children}
    </span>
  );
}

export function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="display text-[40px]">{value.toLocaleString("fr-FR")}</span>
      <span className="text-[15px] text-soft">{label}</span>
    </div>
  );
}

export function ProfileSectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="h2-v3 m-0">
      {children}
    </h2>
  );
}

/** Section « Ses personnages » : les persos de la fiche joueur liée au compte. */
export function ProfileCharacters({
  playerId,
  characters,
}: {
  playerId: string;
  characters: ProfileCharacter[];
}) {
  return (
    <section aria-labelledby="persos-h" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <ProfileSectionTitle id="persos-h">Ses personnages</ProfileSectionTitle>
        <Link
          href={`/joueurs/${playerId}`}
          className="text-[16px] font-semibold text-lilac underline underline-offset-4 hover:text-foreground"
        >
          Voir sa fiche joueur
        </Link>
      </div>
      {characters.length === 0 ? (
        <p className="m-0 text-soft">Aucun personnage lié pour l&apos;instant.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(190px,46%),1fr))] gap-3.5">
          {characters.map((c) => {
            const shown = c.etat ?? c.etatVie;
            return (
              <Poster
                key={c.id}
                href={`/personnages/${c.id}`}
                nom={c.nom}
                imageUrl={c.imageUrl}
                versions={c.version ? [c.version] : []}
                gray={c.etatVie === "MORT"}
                sub={shown !== "EN_VIE" ? ETAT_BADGE[shown].label : undefined}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
