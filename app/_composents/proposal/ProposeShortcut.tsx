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
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-panel px-4 text-[15px] font-semibold text-foreground transition-colors hover:bg-raise"
      >
        <Plus className="h-4 w-4" aria-hidden />
        {label}
      </button>
      {open && <ProposalDialog kind={kind} character={character} onClose={() => setOpen(false)} />}
    </>
  );
}
