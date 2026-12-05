"use client";

import { anton } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { useState, type ReactNode } from "react";

/**
 * Bloc des membres d'une version : titre, bascule Grades / Sections (si les deux vues existent)
 * et interrupteur « Anciens ». Les vues sont rendues côté serveur ; les anciens (persos que le joueur
 * ne joue plus, ou partis du groupe) portent la classe `group-data-[anciens=off]/m:hidden` et
 * disparaissent tant que l'interrupteur est éteint.
 */
export default function MembersView({
  title,
  grades,
  sections,
  formerCount,
  defaultFormer,
}: {
  title: string;
  grades: ReactNode | null;
  sections: ReactNode | null;
  formerCount: number;
  /** Allumé d'office quand personne n'est actif (groupe dissous, ancienne version). */
  defaultFormer: boolean;
}) {
  const [view, setView] = useState<"grades" | "sections">("grades");
  const [showFormer, setShowFormer] = useState(defaultFormer);
  const both = grades !== null && sections !== null;
  const content = both ? (view === "grades" ? grades : sections) : (grades ?? sections);

  const tab = (id: "grades" | "sections", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === id}
      onClick={() => setView(id)}
      className={cn(
        "min-h-9 rounded-md border px-3.5 text-[13px] font-bold",
        view === id
          ? "border-[#ECECEE] bg-[#ECECEE] text-[#0E0F12]"
          : "border-[#3A3E47] text-[#C4C7CF] hover:border-[#6E7380]",
      )}
    >
      {label}
    </button>
  );

  return (
    <section
      aria-labelledby="hier-h"
      data-anciens={showFormer ? "on" : "off"}
      className="group/m flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="hier-h"
          className={cn(anton.className, "m-0 text-[28px] font-normal uppercase sm:text-[34px]")}
        >
          {title}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {both && (
            <div role="tablist" aria-label="Affichage" className="flex gap-2">
              {tab("grades", "Grades")}
              {tab("sections", "Sections")}
            </div>
          )}
          {formerCount > 0 && (
            <button
              type="button"
              role="switch"
              aria-checked={showFormer}
              onClick={() => setShowFormer((v) => !v)}
              className="flex min-h-9 items-center gap-2 rounded-md border border-[#3A3E47] px-3 text-[13px] font-bold text-[#C4C7CF] hover:border-[#6E7380]"
            >
              <span
                aria-hidden
                className={cn(
                  "relative h-4.5 w-8 rounded-full transition-colors",
                  showFormer ? "bg-[#2F6FEB]" : "bg-[#3A3E47]",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-all",
                    showFormer ? "left-4" : "left-0.5",
                  )}
                />
              </span>
              Anciens ({formerCount})
            </button>
          )}
        </div>
      </div>
      {content}
    </section>
  );
}
