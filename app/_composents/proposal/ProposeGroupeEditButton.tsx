"use client";

import { GroupeEditDialog, type GroupeEditTarget } from "@/app/_composents/proposal/ProposeOtherDialogs";
import { useUser } from "@clerk/nextjs";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** « Modifier la fiche » sur la page d'un groupe : ouvre le formulaire (connexion requise). */
export default function ProposeGroupeEditButton({ groupe }: { groupe: GroupeEditTarget }) {
  const { isSignedIn } = useUser();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function onClick() {
    if (!isSignedIn) {
      const back = window.location.pathname + window.location.search;
      router.push(`/sign-in?redirect_url=${encodeURIComponent(back)}`);
      return;
    }
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-md bg-ink px-5 text-[16px] font-bold text-foreground hover:bg-raise"
      >
        <Pencil className="h-5 w-5" aria-hidden />
        Modifier la fiche
      </button>
      {open && <GroupeEditDialog groupe={groupe} onClose={() => setOpen(false)} />}
    </>
  );
}
