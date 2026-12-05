"use client";

import { ProposalDialog } from "@/app/_composents/proposal/ProposeMenu";
import { useUser } from "@clerk/nextjs";
import { Plus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

/** Raccourci sur une fiche : ouvre le formulaire de relation ou de musique avec le personnage déjà choisi. */
export default function ProposeShortcut({
  kind,
  character,
  label,
}: {
  kind: "relation" | "sound";
  character: { id: string; nom: string };
  label: string;
}) {
  const { isSignedIn } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() =>
          isSignedIn ? setOpen(true) : router.push(`/sign-in?redirect_url=${pathname}`)
        }
        className="flex min-h-8 items-center gap-1 rounded-lg border border-dashed border-[#3A3E47] px-3 text-[13px] text-[#8AB4FF] hover:border-[#6E7380]"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        {label}
      </button>
      {open && <ProposalDialog kind={kind} character={character} onClose={() => setOpen(false)} />}
    </>
  );
}
