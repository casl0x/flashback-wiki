"use client";

import { useProposal } from "@/app/_composents/proposal/ProposalProvider";
import { useUser } from "@clerk/nextjs";
import { Pencil } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Entrée du « mode proposition » sur une fiche : remplace l'ancienne modale.
 * Par défaut le bouton habituel du bas de colonne ; avec `triggerLabel`, un lien en ligne.
 */
export default function ProposeEditButton({
  triggerLabel,
  triggerClassName,
}: {
  triggerLabel?: string;
  triggerClassName?: string;
}) {
  const { isSignedIn } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const { editing, start, stop } = useProposal();

  function onClick() {
    if (!isSignedIn) {
      router.push(`/sign-in?redirect_url=${pathname}`);
      return;
    }
    if (editing) {
      stop();
      return;
    }
    start();
    // Le panneau apparaît au prochain rendu : on l'amène à l'écran ensuite.
    requestAnimationFrame(() =>
      document
        .getElementById("proposition")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  if (triggerLabel) {
    return (
      <button type="button" onClick={onClick} className={triggerClassName}>
        {triggerLabel}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={editing}
      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-[11px] text-text-muted transition-colors hover:border-border-mid hover:text-text-secondary"
    >
      <Pencil className="h-3 w-3" />
      {editing ? "Quitter le mode proposition" : "Proposer une modification"}
    </button>
  );
}
