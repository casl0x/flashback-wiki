"use client";

import { Character } from "@/lib/db";
import CharacterCard from "./CharacterCard";

type Props = { chars: Character[]; onSelect?: (c: Character) => void };

export default function CharactersGrid({ chars, onSelect }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
      {chars.map((c) => (
        <CharacterCard key={c.id} character={c} onClick={onSelect ? () => onSelect(c) : undefined} />
      ))}
    </div>
  );
}
