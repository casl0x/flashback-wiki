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
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Historique complet →
        </button>
      )}
    />
  );
}
