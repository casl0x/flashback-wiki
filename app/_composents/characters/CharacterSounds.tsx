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
  const shortcut = (
    <ProposeShortcut kind="sound" character={character} label="Proposer une musique" />
  );

  if (sounds.length === 0)
    return (
      <section aria-labelledby="sons-h" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <SectionTitle id="sons-h">Sons</SectionTitle>
          {shortcut}
        </div>
        <p className="m-0 text-[13px] text-[#9AA0AA]">Aucun son pour l&apos;instant.</p>
      </section>
    );

  return (
    <section aria-labelledby="sons-h" className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle id="sons-h">Sons</SectionTitle>
        <div className="flex items-center gap-3">
          <span className="text-[13px] text-[#9AA0AA]">
            {sounds.length} son{sounds.length > 1 ? "s" : ""}
          </span>
          {shortcut}
        </div>
      </div>
      <SoundList sounds={sounds} />
    </section>
  );
}
