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
import { ArrowDown, ArrowUp, X } from "lucide-react";

/** Passage en cours de saisie (valeurs texte, vides tant qu'elles ne sont pas choisies). */
export type PassageDraft = {
  key: string;
  kind: "metier" | "groupe";
  /** Passage déjà sur la fiche : en lecture, seule sa place dans la liste se change. */
  existing?: ExistingPassage;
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
  /** Actuel sur la fiche : le dernier, ou un second métier marqué actuel. */
  actuel?: boolean;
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
    .filter((d) => !d.existing && d.groupe.trim())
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

export const passageCount = (drafts: PassageDraft[]) =>
  drafts.filter((d) => !d.existing && d.groupe.trim()).length;

/** Passages de la fiche, dans l'ordre affiché, prêts à être déplacés. */
export function existingDrafts(existing: { metier: ExistingPassage[]; groupe: ExistingPassage[] }): PassageDraft[] {
  return (["metier", "groupe"] as const).flatMap((kind) =>
    existing[kind].map((e) => ({
      key: `m:${e.key}`,
      kind,
      existing: e,
      groupe: e.groupe,
      versionId: e.version?.id ?? "",
      grade: "",
      section: "",
      note: "",
    })),
  );
}

/**
 * Ordre proposé du parcours : `m:<id>` pour un passage de la fiche, `p:<n>` pour le n-ième passage
 * proposé (voir toPassages). Les passages vides sont ignorés.
 */
export function toOrdre(drafts: PassageDraft[]): string[] {
  let n = 0;
  return drafts.flatMap((d) => {
    if (d.existing) return [d.key];
    if (!d.groupe.trim()) return [];
    return [`p:${n++}`];
  });
}

/**
 * Vrai si l'ordre change vraiment : passages de la fiche déplacés, ou un passage proposé placé
 * avant un passage de la fiche (sinon il s'ajoute à la fin, comme par défaut).
 */
export function ordreChanged(drafts: PassageDraft[], initial: PassageDraft[]): boolean {
  const kept = drafts.filter((d) => d.existing).map((d) => d.key);
  if (kept.join("|") !== initial.map((d) => d.key).join("|")) return true;
  for (const kind of ["metier", "groupe"] as const) {
    const side = drafts.filter((d) => d.kind === kind && (d.existing || d.groupe.trim()));
    const firstNew = side.findIndex((d) => !d.existing);
    if (firstNew >= 0 && side.slice(firstNew).some((d) => d.existing)) return true;
  }
  return false;
}

/** Brouillon relu : passages de la fiche et proposés, remis dans l'ordre gardé. */
export function restoreDrafts(
  initial: PassageDraft[],
  passages: ParcoursPassage[] | null | undefined,
  ordre: string[] | null | undefined,
): PassageDraft[] {
  const added = fromPassages(passages);
  if (!ordre?.length) return [...initial, ...added];
  const out: PassageDraft[] = [];
  for (const ref of ordre) {
    const d = ref.startsWith("p:") ? added[Number(ref.slice(2))] : initial.find((x) => x.key === ref);
    if (d && !out.includes(d)) out.push(d);
  }
  // Ce que l'ordre gardé ne cite pas (passage disparu de la fiche, ajout) reste à la fin.
  return [...out, ...initial.filter((d) => !out.includes(d)), ...added.filter((d) => !out.includes(d))];
}

function OrderButtons({
  index,
  length,
  onMove,
  label,
}: {
  index: number;
  length: number;
  onMove: (to: number) => void;
  label: string;
}) {
  return (
    <span className="flex flex-none flex-col">
      <button
        type="button"
        aria-label={`Monter ${label}`}
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
        className="flex h-4.25 w-7 items-center justify-center text-[#9AA0AA] hover:text-white disabled:opacity-30"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        aria-label={`Descendre ${label}`}
        disabled={index === length - 1}
        onClick={() => onMove(index + 1)}
        className="flex h-4.25 w-7 items-center justify-center text-[#9AA0AA] hover:text-white disabled:opacity-30"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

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
 * les passages de la fiche en lecture et les passages proposés, chacun avec sa version, rangés avec les flèches.
 */
export default function ParcoursEditor({
  kind,
  choices,
  versions,
  value,
  onChange,
  defaultVersion = "",
}: {
  kind: "metier" | "groupe";
  /** Groupes de ce côté seulement. */
  choices: GroupeChoice[];
  versions: VersionOption[];
  /** Tout le parcours (les deux côtés, passages de la fiche compris) : seuls ceux de `kind` sont affichés ici. */
  value: PassageDraft[];
  onChange: (next: PassageDraft[]) => void;
  defaultVersion?: string;
}) {
  const metier = kind === "metier";
  const rows = value.filter((d) => d.kind === kind);
  const update = (key: string, patch: Partial<PassageDraft>) =>
    onChange(value.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const remove = (key: string) => onChange(value.filter((d) => d.key !== key));
  // Déplace une ligne de ce côté ; l'autre côté garde ses places dans la liste.
  const move = (from: number, to: number) => {
    const order = [...rows];
    const [x] = order.splice(from, 1);
    order.splice(to, 0, x);
    let i = 0;
    onChange(value.map((d) => (d.kind === kind ? order[i++] : d)));
  };
  const add = () =>
    onChange([
      ...value,
      { key: newKey(), kind, groupe: "", versionId: defaultVersion, grade: "", section: "", note: "" },
    ]);
  const versionById = new Map(versions.map((v) => [v.id, v]));

  return (
    <div className="flex flex-col gap-2">
      {rows.length === 0 && (
        <p className="m-0 text-[13px] text-[#9AA0AA]">{metier ? "Aucun métier." : "Aucun groupe."}</p>
      )}

      {rows.map((d, i) => {
        const v = d.versionId ? versionById.get(d.versionId) : null;
        const last = i === rows.length - 1;
        const order = (
          <OrderButtons
            index={i}
            length={rows.length}
            label={d.groupe || (metier ? "ce métier" : "ce groupe")}
            onMove={(to) => move(i, to)}
          />
        );
        if (d.existing) {
          const e = d.existing;
          return (
            <div
              key={d.key}
              className="flex items-center gap-2 rounded-lg border border-[#23262D] bg-[#0B0C0F] px-2 py-1.5"
            >
              {order}
              <VersionBadge v={e.version} />
              <span className="min-w-0 flex-1 truncate text-[14px] text-[#C4C7CF]">
                <span className="font-semibold text-[#ECECEE]">{e.groupe}</span>
                {e.detail && <span className="text-[#9AA0AA]"> · {e.detail}</span>}
              </span>
              {(last || e.actuel) && (
                <span className="rounded-full bg-[#11281C] px-2 py-px text-[11px] font-bold text-[#6EE7A0]">
                  actuel
                </span>
              )}
            </div>
          );
        }
        return (
          <div
            key={d.key}
            className="flex flex-col gap-2 rounded-lg border border-[#2D70E9] bg-[#0B0C0F] p-2"
          >
            {/* Étage 1 : version, groupe ; « proposé » et retrait calés à droite. */}
            <div className="flex items-center gap-2">
              {order}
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
                {last ? "proposé · actuel" : "proposé"}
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
              <div className="flex flex-col gap-2 sm:pl-33">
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
        Les flèches règlent l’ordre (le dernier est l’actuel ; sur la fiche, les passages restent rangés par
        version). Choisis la version de chaque passage. Un passage sans version sur la fiche est complété ; une autre
        version ajoute un passage. Il manque un groupe ? Dis-le dans ton message pour la modération.
      </span>
    </div>
  );
}
