"use client";

import {
  FilterChip,
  FilterOption,
  FilterPanel,
  FilterRow,
  FilterSearch,
  FilterSummary,
  FilterToggle,
  SortToggle,
} from "@/app/_composents/v3/filters";
import { ETAT_VIE_CONFIG } from "./LifeStateIcon";

export type RoleFilter = "all" | "civil" | "illegal";
export type SortOrder = "a→z" | "z→a";

export type VersionOption = {
  id: string;
  label: string;
  color: string | null;
  ordre: string;
};

/** Groupe de pastilles ajouté au panneau (ex. « Il manque » dans l'admin). */
export type ExtraFilterGroup = {
  title: string;
  hint?: string;
  options: {
    key: string;
    label: string;
    title?: string;
    selected: boolean;
    onToggle: () => void;
  }[];
};

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  versions: VersionOption[];
  versionFilter: string;
  onVersionChange: (value: string) => void;
  etatFilter: string;
  onEtatChange: (value: string) => void;
  roleFilter: RoleFilter;
  onRoleChange: (value: RoleFilter) => void;
  sort: SortOrder;
  onSortChange: (value: SortOrder) => void;
  showPanel: boolean;
  onTogglePanel: () => void;
  resultCount: number;
  /** Remise à zéro atomique des filtres (évite N mises à jour successives, ex. via l'URL). */
  onResetFilters?: () => void;
  extraFilters?: ExtraFilterGroup[];
};

const ROLE_LABELS: Record<RoleFilter, string> = {
  all: "Tous les rôles",
  civil: "Civil",
  illegal: "Illégal",
};

export default function CharacterFilterBar({
  onResetFilters,
  query,
  onQueryChange,
  versions,
  versionFilter,
  onVersionChange,
  etatFilter,
  onEtatChange,
  roleFilter,
  onRoleChange,
  sort,
  onSortChange,
  showPanel,
  onTogglePanel,
  resultCount,
  extraFilters = [],
}: Props) {
  const activeExtras = extraFilters.flatMap((g) => g.options.filter((o) => o.selected));
  const activeFilterCount =
    [
      versionFilter !== "all",
      etatFilter !== "all",
      roleFilter !== "all",
    ].filter(Boolean).length + activeExtras.length;

  const hasActiveFilters = activeFilterCount > 0;

  const resetAll = () => {
    if (onResetFilters) return onResetFilters();
    onVersionChange("all");
    onEtatChange("all");
    onRoleChange("all");
  };

  const activeVersion = versions.find((v) => v.id === versionFilter);
  const activeEtat = ETAT_VIE_CONFIG.find((e) => e.key === etatFilter);
  const activeRole = roleFilter !== "all" ? ROLE_LABELS[roleFilter] : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <FilterSearch value={query} onValue={onQueryChange} placeholder="Tape un nom, un groupe ou un joueur" />
        <FilterToggle open={showPanel} count={activeFilterCount} onClick={onTogglePanel} />
        <SortToggle sort={sort} onChange={onSortChange} />
      </div>

      {showPanel && (
        <FilterPanel>
          <FilterRow title="Version">
            {versions.map((v) => (
              <FilterOption
                key={v.id}
                on={v.id === versionFilter}
                color={v.color}
                title={v.label}
                onClick={() => onVersionChange(v.id === versionFilter ? "all" : v.id)}
              >
                {v.id}
              </FilterOption>
            ))}
          </FilterRow>
          <FilterRow title="État">
            {ETAT_VIE_CONFIG.map((e) => (
              <FilterOption
                key={e.key}
                on={e.key === etatFilter}
                onClick={() => onEtatChange(e.key === etatFilter ? "all" : e.key)}
              >
                {e.label}
              </FilterOption>
            ))}
          </FilterRow>
          <FilterRow title="Rôle">
            {(["civil", "illegal"] as const).map((r) => (
              <FilterOption key={r} on={roleFilter === r} onClick={() => onRoleChange(roleFilter === r ? "all" : r)}>
                {ROLE_LABELS[r]}
              </FilterOption>
            ))}
          </FilterRow>
          {extraFilters.map((g) => (
            <FilterRow key={g.title} title={g.title}>
              {g.options.map((o) => (
                <FilterOption key={o.key} on={o.selected} onClick={o.onToggle} title={o.title}>
                  {o.label}
                </FilterOption>
              ))}
              {g.hint && <span className="text-[14px] text-soft">{g.hint}</span>}
            </FilterRow>
          ))}
        </FilterPanel>
      )}

      <FilterSummary
        onReset={hasActiveFilters ? resetAll : undefined}
        count={`${resultCount} personnage${resultCount > 1 ? "s" : ""}`}
      >
        {activeVersion && (
          <FilterChip label={activeVersion.id} color={activeVersion.color} onRemove={() => onVersionChange("all")} />
        )}
        {activeEtat && <FilterChip label={activeEtat.label} onRemove={() => onEtatChange("all")} />}
        {activeRole && <FilterChip label={activeRole} onRemove={() => onRoleChange("all")} />}
        {activeExtras.map((o) => (
          <FilterChip key={o.key} label={o.label} onRemove={o.onToggle} />
        ))}
      </FilterSummary>
    </div>
  );
}
