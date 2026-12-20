"use client";

import {
  GradePicker,
  GroupePicker,
  SectionPicker,
  type GroupeChoice,
} from "@/app/_composents/proposal/GroupeChoices";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ParcoursPassage } from "@/lib/suggestion-kinds";
import { X } from "lucide-react";

/** Passage en cours de saisie (valeurs texte, vides tant qu'elles ne sont pas choisies). */
export type PassageDraft = {
  key: string;
  kind: "metier" | "groupe";
  groupe: string;
  versionId: string;
  grade: string;
  section: string;
  note: string;
};

/** Passage déjà sur la fiche, affiché pour situer les ajouts. */
export type ExistingPassage = {
  key: string;
  groupe: string;
  version: { id: string; color: string | null; label?: string } | null;
  detail: string;
};

type VersionOption = { id: string; label: string; color: string | null };

/** Texte lisible sur une couleur de version (même règle que la fiche). */
function textOn(hex: string): string {
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return "#FFFFFF";
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? "#121212" : "#FFFFFF";
}

const newKey = () => `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Ce qui part à l'API : seulement les passages dont le groupe est choisi. */
export function toPassages(drafts: PassageDraft[]): ParcoursPassage[] {
  return drafts
    .filter((d) => d.groupe.trim())
    .map((d) => ({
      kind: d.kind,
      groupe: d.groupe.trim(),
      versionId: d.versionId || null,
      grade: d.grade || null,
      section: d.kind === "metier" ? d.section || null : null,
      note: d.note.trim() || null,
    }));
}

/** Reprise d'une proposition envoyée (ou d'un brouillon) dans l'éditeur. */
export function fromPassages(passages: ParcoursPassage[] | null | undefined): PassageDraft[] {
  return (passages ?? []).map((p) => ({
    key: newKey(),
    kind: p.kind,
    groupe: p.groupe,
    versionId: p.versionId ?? "",
    grade: p.grade ?? "",
    section: p.section ?? "",
    note: p.note ?? "",
  }));
}

export const passageCount = (drafts: PassageDraft[]) => drafts.filter((d) => d.groupe.trim()).length;

function VersionBadge({ v }: { v: ExistingPassage["version"] }) {
  return (
    <span
      className="flex h-6 w-11 flex-none items-center justify-center rounded text-[12px] font-bold"
      style={{ background: v?.color ?? "#3A3E47", color: textOn(v?.color ?? "#3A3E47") }}
      title={v?.label}
    >
      {v?.id ?? "—"}
    </span>
  );
}

/**
 * Parcours d'un côté (métiers ou groupes), dans le style de l'éditeur de l'admin :
 * les passages de la fiche en lecture, puis les passages proposés, chacun avec sa version.
 */
export default function ParcoursEditor({
  kind,
  choices,
  versions,
  existing = [],
  value,
  onChange,
  defaultVersion = "",
}: {
  kind: "metier" | "groupe";
  /** Groupes de ce côté seulement. */
  choices: GroupeChoice[];
  versions: VersionOption[];
  existing?: ExistingPassage[];
  /** Tous les passages proposés (les deux côtés) : seuls ceux de `kind` sont affichés ici. */
  value: PassageDraft[];
  onChange: (next: PassageDraft[]) => void;
  defaultVersion?: string;
}) {
  const metier = kind === "metier";
  const rows = value.filter((d) => d.kind === kind);
  const update = (key: string, patch: Partial<PassageDraft>) =>
    onChange(value.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const remove = (key: string) => onChange(value.filter((d) => d.key !== key));
  const add = () =>
    onChange([
      ...value,
      { key: newKey(), kind, groupe: "", versionId: defaultVersion, grade: "", section: "", note: "" },
    ]);
  const versionById = new Map(versions.map((v) => [v.id, v]));

  return (
    <div className="flex flex-col gap-2">
      {existing.length === 0 && rows.length === 0 && (
        <p className="m-0 text-[13px] text-[#9AA0AA]">{metier ? "Aucun métier." : "Aucun groupe."}</p>
      )}

      {existing.map((e, i) => (
        <div
          key={e.key}
          className="flex items-center gap-2 rounded-lg border border-[#23262D] bg-[#0B0C0F] px-2 py-1.5"
        >
          <VersionBadge v={e.version} />
          <span className="min-w-0 flex-1 truncate text-[14px] text-[#C4C7CF]">
            <span className="font-semibold text-[#ECECEE]">{e.groupe}</span>
            {e.detail && <span className="text-[#9AA0AA]"> · {e.detail}</span>}
          </span>
          {i === existing.length - 1 && rows.length === 0 && (
            <span className="rounded-full bg-[#11281C] px-2 py-px text-[11px] font-bold text-[#6EE7A0]">
              actuel
            </span>
          )}
        </div>
      ))}

      {rows.map((d) => {
        const v = d.versionId ? versionById.get(d.versionId) : null;
        return (
          <div
            key={d.key}
            className="flex flex-col gap-2 rounded-lg border border-[#2D70E9] bg-[#0B0C0F] p-2"
          >
            {/* Étage 1 : version, groupe ; « proposé » et retrait calés à droite. */}
            <div className="flex items-center gap-2">
              <Select
                value={d.versionId || null}
                items={versions.map((x) => ({ value: x.id, label: x.id }))}
                onValueChange={(x) => update(d.key, { versionId: (x as string | null) ?? "" })}
              >
                <SelectTrigger
                  className="w-22 flex-none font-bold"
                  aria-label="Version"
                  style={v?.color ? { color: v.color } : undefined}
                >
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {versions.map((x) => (
                      <SelectItem key={x.id} value={x.id}>
                        {x.id} — {x.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <div className="min-w-0 flex-1">
                <GroupePicker
                  choices={choices}
                  value={d.groupe}
                  placeholder={metier ? "Entreprise ou service public…" : "Groupe…"}
                  // Grade et sections dépendent du groupe choisi.
                  onChange={(nom) => update(d.key, { groupe: nom, grade: "", section: "" })}
                />
              </div>
              <span className="hidden rounded-full bg-[#13213A] px-2 py-px text-[11px] font-bold text-[#8AB4FF] sm:inline">
                proposé
              </span>
              <button
                type="button"
                onClick={() => remove(d.key)}
                aria-label={`Retirer ${d.groupe || (metier ? "ce métier" : "ce groupe")}`}
                className="flex-none rounded p-1 text-[#9FA5AE] hover:text-[#ECECEE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* Étage 2 : grade, sections (métiers), précision. */}
            {d.groupe && (
              <div className="flex flex-col gap-2 sm:pl-24">
                <GradePicker
                  choices={choices}
                  groupe={d.groupe}
                  value={d.grade}
                  onChange={(g) => update(d.key, { grade: g })}
                />
                {metier && (
                  <SectionPicker
                    choices={choices}
                    groupe={d.groupe}
                    value={d.section}
                    onChange={(x) => update(d.key, { section: x })}
                  />
                )}
                <Input
                  aria-label="Précision dans la hiérarchie"
                  placeholder={
                    metier
                      ? "Précision (facultatif) : par intérim, responsable des urgences…"
                      : "Précision (facultatif) : bras droit, en période d’essai…"
                  }
                  maxLength={80}
                  value={d.note}
                  onChange={(e) => update(d.key, { note: e.target.value })}
                />
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={add}
        className="self-start rounded-md border border-[#3A3E47] px-3 py-1.5 text-[13px] font-bold text-[#ECECEE] hover:border-[#6E7380]"
      >
        {metier ? "+ Ajouter au parcours" : "+ Ajouter un groupe"}
      </button>
      <span className="text-[12px] text-[#9AA0AA]">
        Choisis la version de chaque passage. Un passage sans version sur la fiche est complété ; une autre
        version ajoute un passage. Il manque un groupe ? Dis-le dans ton message pour la modération.
      </span>
    </div>
  );
}
