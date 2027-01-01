"use client";

import {
  GroupeDialog,
  LoreDialog,
  RelationDialog,
  SoundDialog,
  type PickedCharacter,
} from "@/app/_composents/proposal/ProposeOtherDialogs";
import { CreateCharacterDialog } from "@/app/_composents/user/CreateCharacterWizard";
import { Menu } from "@base-ui/react/menu";
import { useUser } from "@clerk/nextjs";
import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

export type ProposalKind = "character" | "relation" | "sound" | "groupe" | "lore";

const ITEMS: { kind: ProposalKind; title: string; text: string }[] = [
  { kind: "character", title: "Un personnage", text: "Créer une fiche" },
  { kind: "relation", title: "Une relation", text: "Lier deux personnages" },
  { kind: "sound", title: "Une musique", text: "Un titre pour une fiche" },
  { kind: "groupe", title: "Une entreprise ou un groupe", text: "Service public, gang, association…" },
  { kind: "lore", title: "Un événement du lore", text: "Un moment marquant, avec ses clips" },
];

/** Ouvre le formulaire d'un type de proposition (fenêtre montée à l'ouverture, démontée à la fermeture). */
export function ProposalDialog({
  kind,
  character,
  onClose,
}: {
  kind: ProposalKind;
  character?: PickedCharacter;
  onClose: () => void;
}) {
  if (kind === "character") return <CreateCharacterDialog onClose={onClose} />;
  if (kind === "relation") return <RelationDialog onClose={onClose} character={character} />;
  if (kind === "sound") return <SoundDialog onClose={onClose} character={character} />;
  if (kind === "lore") return <LoreDialog onClose={onClose} />;
  return <GroupeDialog onClose={onClose} />;
}

/** Menu « Proposer » : un seul point d'entrée pour tous les types de proposition. */
export default function ProposeMenu({ className, label = "Proposer" }: { className?: string; label?: string }) {
  const { isSignedIn } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [kind, setKind] = useState<ProposalKind | null>(null);

  function choose(k: ProposalKind) {
    if (!isSignedIn) {
      router.push(`/sign-in?redirect_url=${pathname}`);
      return;
    }
    setKind(k);
  }

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          className={
            className ??
            "flex min-h-11 items-center gap-1.5 rounded-md border border-[#7C3AED] bg-[#2B1A4D] px-3.5 text-[14px] font-bold text-[#F4EEFF] hover:bg-[#34205C]"
          }
        >
          <Plus className="h-4 w-4" aria-hidden />
          {label}
          <ChevronDown className="hidden h-4 w-4 sm:block" aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={6} className="z-50">
            <Menu.Popup className="w-72 rounded-xl border border-[#332845] bg-[#1A1323] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)] outline-none">
              {ITEMS.map((it) => (
                <Menu.Item
                  key={it.kind}
                  onClick={() => choose(it.kind)}
                  className="flex cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2 text-left outline-none data-highlighted:bg-[#2B1A4D]"
                >
                  <span className="text-[14px] font-bold text-[#F4EEFF]">{it.title}</span>
                  <span className="text-[12px] text-[#B9ABCF]">{it.text}</span>
                </Menu.Item>
              ))}
              <div className="mt-1 border-t border-[#2A2038] pt-1">
                <Menu.LinkItem
                  render={<Link href="/profil#propositions" />}
                  className="block rounded-lg px-3 py-2 text-[13px] text-[#CDB4FF] outline-none data-highlighted:bg-[#2B1A4D]"
                >
                  Voir mes propositions →
                </Menu.LinkItem>
              </div>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      {kind && <ProposalDialog kind={kind} onClose={() => setKind(null)} />}
    </>
  );
}
