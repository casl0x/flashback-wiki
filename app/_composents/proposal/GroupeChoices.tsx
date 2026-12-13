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
import { PARCOURS_TYPES } from "@/lib/groupe-types";
import { formatSectionPicks, parseSectionPicks } from "@/lib/section-picks";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

/** Une entreprise ou un service public avec ce qu'il y a déjà en base (grades, sections). */
export type GroupeChoice = {
  nom: string;
  type: string;
  grades: string[];
  sections: { nom: string; grades: string[] }[];
};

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

/** Métiers = entreprises et services publics ; groupes = gangs, orgas, GM, associations… */
export function choicesOf(choices: GroupeChoice[], kind: "metier" | "groupe"): GroupeChoice[] {
  return choices.filter(
    (c) => (PARCOURS_TYPES as string[]).includes(c.type) === (kind === "metier"),
  );
}

const find = (choices: GroupeChoice[], nom: string) =>
  choices.find((c) => c.nom.toLowerCase() === nom.trim().toLowerCase()) ?? null;

/** Liste avec recherche : on ne peut choisir que ce qui existe déjà. */
export function SearchPicker({
  id,
  items,
  value,
  onChange,
  placeholder,
}: {
  id?: string;
  items: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <Combobox
      items={items}
      value={value || null}
      onValueChange={(v) => onChange((v as string | null) ?? "")}
    >
      <ComboboxInput id={id} className="w-full" placeholder={placeholder} showClear />
      <ComboboxContent>
        <ComboboxEmpty>Introuvable : précise-le dans ton message pour la modération.</ComboboxEmpty>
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

export function GroupePicker({
  id,
  choices,
  value,
  onChange,
  placeholder = "Rechercher…",
}: {
  id?: string;
  choices: GroupeChoice[];
  value: string;
  placeholder?: string;
  /** Changer de groupe remet grade et sections à zéro (ils dépendent du groupe). */
  onChange: (nom: string) => void;
}) {
  return (
    <SearchPicker
      id={id}
      items={choices.map((c) => c.nom)}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
    />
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
  if (!choice) return <Hint>Choisis d’abord le métier ou le groupe ci-dessus.</Hint>;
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

/** Sections cochables, chacune avec son grade de section s'il y en a ; valeur : voir lib/section-picks. */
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
  if (!choice) return <Hint>Choisis d’abord le métier ou le groupe ci-dessus.</Hint>;
  if (choice.sections.length === 0)
    return <Hint>Ce groupe n’a pas de sections enregistrées.</Hint>;
  const picks = parseSectionPicks(value);
  const pick = (nom: string) => picks.find((p) => p.section === nom);
  // On garde l'ordre du groupe, quel que soit l'ordre des clics.
  const emit = (next: { section: string; grade: string | null }[]) =>
    onChange(
      formatSectionPicks(
        choice.sections.flatMap((s) => next.filter((p) => p.section === s.nom)),
      ),
    );
  return (
    <ul
      className="m-0 flex list-none flex-col gap-1 rounded-[10px] border border-[#23232E] bg-[#1E1E2A] p-2"
      aria-label="Sections"
    >
      {choice.sections.map((s) => {
        const current = pick(s.nom);
        return (
          <li key={s.nom} className="flex flex-wrap items-center justify-between gap-2">
            <label
              className={cn(
                "flex min-w-40 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[14px] hover:bg-[#25263A]",
                current ? "text-[#ECECEE]" : "text-[#9FA5AE]",
              )}
            >
              <input
                type="checkbox"
                checked={!!current}
                onChange={() =>
                  emit(
                    current
                      ? picks.filter((p) => p.section !== s.nom)
                      : [...picks, { section: s.nom, grade: null }],
                  )
                }
                className="h-4 w-4 accent-[#2D70E9]"
              />
              {s.nom}
            </label>
            {current && s.grades.length > 0 && (
              <Select
                value={current.grade}
                items={s.grades.map((g) => ({ value: g, label: g }))}
                onValueChange={(g) =>
                  emit(
                    picks.map((p) =>
                      p.section === s.nom ? { ...p, grade: (g as string | null) ?? null } : p,
                    ),
                  )
                }
              >
                <SelectTrigger size="sm" className="min-w-44" aria-label={`Grade dans ${s.nom}`}>
                  <SelectValue placeholder="Grade de section…" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="end">
                  {s.grades.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="m-0 text-[13px] text-[#9FA5AE]">{children}</p>;
}

/** Rappel sous les listes : ce qui manque se signale à la modération, pas dans un champ libre. */
export function MissingHint() {
  return (
    <p className="m-0 text-[12px] text-[#6E7380]">
      Il manque quelque chose ? Dis-le dans ton message pour la modération.
    </p>
  );
}
