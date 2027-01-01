"use client";

// Barre de recherche et panneau de filtres communs aux listes du site et de l'admin.
import { textOn } from "@/lib/color";
import { cn } from "@/lib/utils";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

export function FilterSearch({ onValue, ...props }: Omit<ComponentProps<"input">, "onChange"> & { onValue: (v: string) => void }) {
  return (
    <div className="relative min-w-full flex-1 sm:min-w-55">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5E4E77]" aria-hidden />
      <input
        type="search"
        {...props}
        aria-label={props["aria-label"] ?? props.placeholder}
        onChange={(e) => onValue(e.target.value)}
        className="h-13 w-full rounded-md bg-foreground pl-12 pr-4 text-[17px] text-ink placeholder:text-[#5E4E77] focus:outline-3 focus:outline-offset-2 focus:outline-white"
        suppressHydrationWarning
      />
    </div>
  );
}

export function FilterToggle({ open, count, onClick }: { open: boolean; count: number; onClick: () => void }) {
  const on = open || count > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={cn(
        "inline-flex min-h-13 cursor-pointer items-center gap-2 rounded-md px-5 text-[16px] font-bold transition-colors",
        on ? "bg-lilac text-ink hover:bg-[#DCCBFF]" : "bg-panel text-foreground hover:bg-raise",
      )}
    >
      <SlidersHorizontal className="h-5 w-5" aria-hidden />
      Filtres
      {count > 0 && (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-ink px-1.5 text-[13px] text-lilac">
          {count}
        </span>
      )}
    </button>
  );
}

/** Tri alphabétique : un bouton qui bascule. */
export function SortToggle({ sort, onChange }: { sort: "a→z" | "z→a"; onChange: (v: "a→z" | "z→a") => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(sort === "a→z" ? "z→a" : "a→z")}
      className="inline-flex min-h-13 cursor-pointer items-center rounded-md bg-panel px-5 text-[16px] font-bold text-foreground hover:bg-raise"
    >
      {sort === "a→z" ? "De A à Z" : "De Z à A"}
    </button>
  );
}

export function FilterPanel({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4 rounded-md bg-raise p-4 sm:px-5">{children}</div>;
}

export function FilterRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-2 sm:flex-row sm:gap-4">
      <span className="flex-none pt-0 text-[15px] font-semibold sm:w-24 sm:pt-2.5">{title}</span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/** Choix d'un filtre ; `color` (versions) colore le texte, puis le fond une fois choisi. */
export function FilterOption({
  on,
  color,
  children,
  ...props
}: Omit<ComponentProps<"button">, "color"> & { on: boolean; color?: string | null }) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={on}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3.5 text-[15px] font-semibold transition-colors",
        color && "font-display text-[17px] font-normal",
        on ? "bg-foreground text-ink" : "bg-ink text-foreground hover:bg-panel",
      )}
      style={color ? (on ? { background: color, color: textOn(color) } : { color }) : undefined}
    >
      {children}
    </button>
  );
}

/** Ligne sous la barre : filtres actifs à retirer et nombre de résultats. */
export function FilterSummary({ children, onReset, count }: { children?: ReactNode; onReset?: () => void; count: string }) {
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-2 text-[15px]">
      {children}
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="min-h-9 cursor-pointer px-1 font-semibold text-lilac underline underline-offset-4 hover:text-white"
        >
          Tout effacer
        </button>
      )}
      <span className="ml-auto text-soft" aria-live="polite">
        {count}
      </span>
    </div>
  );
}

export function FilterChip({ label, color, onRemove }: { label: string; color?: string | null; onRemove: () => void }) {
  const bg = color || "#CDB4FF";
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Retirer le filtre ${label}`}
      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-3 text-[14px] font-bold"
      style={{ background: bg, color: textOn(bg) }}
    >
      {label}
      <X className="h-4 w-4" aria-hidden />
    </button>
  );
}
