"use client";

import { Children, useState, type ReactNode } from "react";

/** Grille limitée à `limit` éléments, avec un bouton « Voir plus » pour afficher le reste. */
export default function ShowMoreGrid({
  children,
  limit = 6,
  className,
}: {
  children: ReactNode;
  limit?: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const items = Children.toArray(children);
  const hidden = items.length - limit;

  return (
    <div className="flex min-w-0  flex-col gap-2.5">
      <div className={className}>{open ? items : items.slice(0, limit)}</div>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="min-h-12 w-full cursor-pointer rounded-md bg-panel px-4 text-[16px] font-bold text-foreground hover:bg-raise"
        >
          {open ? "Voir moins" : `Voir plus (${hidden})`}
        </button>
      )}
    </div>
  );
}
