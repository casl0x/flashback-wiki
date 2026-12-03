"use client";

import { anton } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { useState, type ReactNode } from "react";

/** Bascule entre la vue par grades et la vue par sections (les deux sont rendues côté serveur). */
export default function ViewSwitch({
  grades,
  sections,
  title,
}: {
  grades: ReactNode;
  sections: ReactNode;
  title: string;
}) {
  const [view, setView] = useState<"grades" | "sections">("grades");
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
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={cn(anton.className, "m-0 text-[28px] font-normal uppercase sm:text-[34px]")}>
          {title}
        </h2>
        <div role="tablist" aria-label="Affichage" className="flex gap-2">
          {tab("grades", "Grades")}
          {tab("sections", "Sections")}
        </div>
      </div>
      {view === "grades" ? grades : sections}
    </section>
  );
}
