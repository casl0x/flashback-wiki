"use client";

import { GroupeEditDialog, type GroupeEditTarget } from "@/app/_composents/proposal/ProposeOtherDialogs";
import { useUser } from "@clerk/nextjs";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** « Proposer une modification » sur la page d'un groupe : ouvre le formulaire (connexion requise). */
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
        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-[12px] text-text-muted transition-colors hover:border-border-mid hover:text-text-secondary"
      >
        <Pencil className="h-3 w-3" aria-hidden />
        Proposer une modification
      </button>
      {open && <GroupeEditDialog groupe={groupe} onClose={() => setOpen(false)} />}
    </>
  );
}
