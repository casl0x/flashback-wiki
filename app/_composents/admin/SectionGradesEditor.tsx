"use client";

import { TextInput } from "@/app/_composents/admin/ui";
import { ArrowDown, ArrowUp, X } from "lucide-react";

export type SectionGradeRow = { key: string; id?: string | null; nom: string; color: string };

let seq = 0;
export const newGradeKey = () => `ng-${++seq}`;

const arrowBtn = "flex h-3.5 w-6 items-center justify-center text-soft hover:text-white disabled:opacity-30";

/** Grades d'une section, du plus haut au plus bas (imbriqué sous la section dans les éditeurs). */
export default function SectionGradesEditor({
  grades,
  onChange,
}: {
  grades: SectionGradeRow[];
  onChange: (next: SectionGradeRow[]) => void;
}) {
  const move = (i: number, to: number) => {
    if (to < 0 || to >= grades.length) return;
    const g = [...grades];
    const [x] = g.splice(i, 1);
    g.splice(to, 0, x);
    onChange(g);
  };
  const set = (key: string, p: Partial<SectionGradeRow>) =>
    onChange(grades.map((x) => (x.key === key ? { ...x, ...p } : x)));

  return (
    <div className="flex w-full flex-col gap-1.5 border-l-2 border-line pl-3">
      {grades.map((g, i) => (
        <div key={g.key} className="flex flex-wrap items-center gap-2">
          <span className="flex flex-none flex-col">
            <button type="button" aria-label="Monter ce grade" disabled={i === 0} onClick={() => move(i, i - 1)} className={arrowBtn}>
              <ArrowUp className="h-3 w-3" />
            </button>
            <button type="button" aria-label="Descendre ce grade" disabled={i === grades.length - 1} onClick={() => move(i, i + 1)} className={arrowBtn}>
              <ArrowDown className="h-3 w-3" />
            </button>
          </span>
          <TextInput
            aria-label="Nom du grade de section"
            placeholder="Ex. Chef d’unité"
            value={g.nom}
            onChange={(e) => set(g.key, { nom: e.target.value })}
            className="min-w-32 flex-[1_1_150px]"
          />
          <input
            type="color"
            aria-label={`Couleur de ${g.nom || "ce grade"}`}
            value={g.color || "#B9ABCF"}
            onChange={(e) => set(g.key, { color: e.target.value })}
            className="h-9 w-10 flex-none cursor-pointer rounded-md border border-[#4D3F63] bg-transparent p-1"
          />
          <button
            type="button"
            aria-label={`Retirer ${g.nom || "ce grade"}`}
            onClick={() => onChange(grades.filter((x) => x.key !== g.key))}
            className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-line text-soft hover:text-[#FF8A8E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...grades, { key: newGradeKey(), id: null, nom: "", color: "" }])}
        className="self-start text-[14px] font-semibold text-lilac underline-offset-4 hover:underline focus-visible:underline hover:text-foreground"
      >
        + Ajouter un grade à cette section
      </button>
    </div>
  );
}
