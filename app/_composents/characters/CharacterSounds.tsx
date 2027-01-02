"use client";

import ProposeShortcut from "@/app/_composents/proposal/ProposeShortcut";
import type { CharacterSound } from "@/lib/character-page";
import SectionTitle from "./SectionTitle";
import SoundList from "./SoundList";

/** Liste des sons du perso. */
export default function CharacterSounds({
  sounds,
  character,
}: {
  sounds: CharacterSound[];
  character: { id: string; nom: string };
}) {
  return (
    <section aria-labelledby="sons-h" className="flex flex-col items-start gap-3">
      <SectionTitle id="sons-h">Ses sons</SectionTitle>
      {sounds.length === 0 ? (
        <p className="m-0 text-[16px] text-soft">Aucun son pour l&apos;instant.</p>
      ) : (
        <div className="w-full">
          <SoundList sounds={sounds} limit={6} />
        </div>
      )}
      <ProposeShortcut kind="sound" character={character} label="Proposer une musique" />
    </section>
  );
}
