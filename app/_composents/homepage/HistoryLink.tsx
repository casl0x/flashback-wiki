"use client";

import ChangelogDialog from "@/app/_composents/changelog/ChangelogDialog";

/** Lien de l'accueil vers les Nouveautés, filtrées sur le wiki. */
export default function HistoryLink() {
  return (
    <ChangelogDialog
      initialKind="wiki"
      trigger={(open) => (
        <button
          type="button"
          onClick={open}
          className="min-h-8 cursor-pointer font-semibold text-lilac underline underline-offset-4 hover:text-white"
        >
          Tout l’historique
        </button>
      )}
    />
  );
}
