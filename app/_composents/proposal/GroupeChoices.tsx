"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

/** Une entreprise ou un service public avec ce qu'il y a déjà en base (grades, sections). */
export type GroupeChoice = { nom: string; grades: string[]; sections: string[] };

/** Charge la liste une fois (quand `active`), sans bloquer le formulaire si elle échoue. */
export function useGroupeChoices(active: boolean): GroupeChoice[] {
  const [choices, setChoices] = useState<GroupeChoice[]>([]);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    fetch("/api/groupes/choix")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        if (!cancelled && Array.isArray(d)) setChoices(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [active]);
  return choices;
}

const find = (choices: GroupeChoice[], nom: string) =>
  choices.find((c) => c.nom.toLowerCase() === nom.trim().toLowerCase()) ?? null;

export function GroupePicker({
  id,
  choices,
  value,
  onChange,
}: {
  id?: string;
  choices: GroupeChoice[];
  value: string;
  /** Changer de groupe remet grade et sections à zéro (ils dépendent du groupe). */
  onChange: (nom: string) => void;
}) {
  return (
    <Combobox
      items={choices.map((c) => c.nom)}
      value={value || null}
      onValueChange={(v) => onChange((v as string | null) ?? "")}
    >
      <ComboboxInput id={id} className="w-full" placeholder="Rechercher une entreprise ou un service public…" showClear />
      <ComboboxContent>
        <ComboboxEmpty>Aucun groupe trouvé.</ComboboxEmpty>
        <ComboboxList>
          {(n: string) => (
            <ComboboxItem key={n} value={n}>
              {n}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export function GradePicker({
  choices,
  groupe,
  value,
  onChange,
}: {
  choices: GroupeChoice[];
  groupe: string;
  value: string;
  onChange: (grade: string) => void;
}) {
  const choice = find(choices, groupe);
  if (!choice) return <Hint>Choisis d’abord l’entreprise ou le service public.</Hint>;
  if (choice.grades.length === 0)
    return <Hint>Ce groupe n’a pas de grades enregistrés.</Hint>;
  return (
    <Select
      value={value || null}
      items={choice.grades.map((g) => ({ value: g, label: g }))}
      onValueChange={(v) => onChange((v as string | null) ?? "")}
    >
      <SelectTrigger className="w-full" aria-label="Grade">
        <SelectValue placeholder="Choisir un grade…" />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {choice.grades.map((g) => (
          <SelectItem key={g} value={g}>
            {g}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Sections cochables ; la valeur est la liste de noms séparés par des virgules. */
export function SectionPicker({
  choices,
  groupe,
  value,
  onChange,
}: {
  choices: GroupeChoice[];
  groupe: string;
  value: string;
  onChange: (sections: string) => void;
}) {
  const choice = find(choices, groupe);
  if (!choice) return <Hint>Choisis d’abord l’entreprise ou le service public.</Hint>;
  if (choice.sections.length === 0)
    return <Hint>Ce groupe n’a pas de sections enregistrées.</Hint>;
  const picked = new Set(
    value
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  );
  const toggle = (nom: string) => {
    const next = new Set(picked);
    if (next.has(nom)) next.delete(nom);
    else next.add(nom);
    onChange(choice.sections.filter((s) => next.has(s)).join(", "));
  };
  return (
    <ul
      className="m-0 grid list-none gap-1 rounded-[10px] border border-[#23232E] bg-[#1E1E2A] p-2 sm:grid-cols-2"
      aria-label="Sections"
    >
      {choice.sections.map((s) => (
        <li key={s}>
          <label
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[14px] hover:bg-[#25263A]",
              picked.has(s) ? "text-[#ECECEE]" : "text-[#9FA5AE]",
            )}
          >
            <input
              type="checkbox"
              checked={picked.has(s)}
              onChange={() => toggle(s)}
              className="h-4 w-4 accent-[#2D70E9]"
            />
            {s}
          </label>
        </li>
      ))}
    </ul>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="m-0 text-[13px] text-[#9FA5AE]">{children}</p>;
}
