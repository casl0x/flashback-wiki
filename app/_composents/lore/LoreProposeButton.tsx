"use client";

import { LoreDialog, type LoreEditTarget } from "@/app/_composents/proposal/ProposeOtherDialogs";
import { useUser } from "@clerk/nextjs";
import { Pencil, Plus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

/** Proposer un nouvel événement du lore, ou (avec `event`) une modification de celui-ci. */
export default function LoreProposeButton({ event }: { event?: LoreEditTarget }) {
  const { isSignedIn } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const Icon = event ? Pencil : Plus;

  return (
    <>
      <button
        type="button"
        onClick={() => (isSignedIn ? setOpen(true) : router.push(`/sign-in?redirect_url=${pathname}`))}
        className={
          event
            ? "inline-flex items-center gap-1.5 rounded-lg border border-[#332845] px-2.5 py-1 text-[11px] text-[#B9ABCF] transition-colors hover:border-[#5E4E77] hover:text-[#DFD6EC]"
            : "inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#E63946] bg-[#1a0f11] px-3.5 text-[14px] font-bold text-[#F4EEFF] hover:bg-[#2a1417]"
        }
      >
        <Icon className={event ? "h-3 w-3" : "h-3.5 w-3.5"} aria-hidden />
        {event ? "Proposer une modification" : "Proposer un événement"}
      </button>
      {open && <LoreDialog event={event} onClose={() => setOpen(false)} />}
    </>
  );
}
