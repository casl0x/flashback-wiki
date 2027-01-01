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
            ? "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-raise px-4 text-[15px] font-semibold text-foreground hover:bg-line"
            : "inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-md bg-violet px-5 text-[16px] font-bold text-white hover:bg-[#6D28D9]"
        }
      >
        <Icon className={"h-4.5 w-4.5"} aria-hidden />
        {event ? "Proposer une modification" : "Proposer un événement"}
      </button>
      {open && <LoreDialog event={event} onClose={() => setOpen(false)} />}
    </>
  );
}
