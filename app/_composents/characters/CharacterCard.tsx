"use client";

import { Poster } from "@/app/_composents/v3/ui";
import { Character } from "@/lib/db";
import { LifeStateIcon } from "./LifeStateIcon";

type Props = { character: Character; onClick?: () => void };

export function getInitials(name: string) {
  return name
    .split(" ")
    .filter((n) => n)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function getAvatarStyle(color: string) {
  return {
    background: `${color}18`,
    color: `${color}CC`,
    borderColor: `${color}60`,
  };
}

/** Affiche d'un perso dans les listes : couleur de sa dernière version, groupe et joueur en dessous. */
export default function CharacterCard({ character, onClick }: Props) {
  const versions = character.versions?.length
    ? [...character.versions].sort((a, b) => a.ordre - b.ordre)
    : character.version
      ? [character.version]
      : [];
  const etat = character.etat ?? character.etatVie;
  const acteurs = character.acteurs?.length
    ? character.acteurs.join(", ")
    : (character.player?.pseudo ?? null);
  const sub = [character.groupes.at(-1)?.nom, acteurs ? `joué par ${acteurs}` : "joueur inconnu"]
    .filter(Boolean)
    .join(", ");

  const poster = (
    <Poster
      className="h-full"
      href={onClick ? undefined : `/personnages/${character.id}`}
      nom={character.nom}
      sub={sub}
      imageUrl={character.imageUrl}
      versions={versions}
      gray={character.etatVie === "MORT"}
      corner={etat && etat !== "EN_VIE" ? <LifeStateIcon etat={etat} /> : null}
    />
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="cursor-pointer text-left">
      {poster}
    </button>
  ) : (
    poster
  );
}
