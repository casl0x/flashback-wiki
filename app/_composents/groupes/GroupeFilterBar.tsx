"use client";

import type { SortOrder, VersionOption } from "@/app/_composents/characters/CharacterFilterBar";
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
import {
  GROUPE_JURIDICTIONS,
  CATEGORIE_TYPES,
  GROUPE_JURIDICTION_LABEL,
  GROUPE_STATUTS,
  GROUPE_STATUT_LABEL,
  GROUPE_TYPES,
  GROUPE_TYPE_META,
  type GroupeJuridiction,
  type GroupeStatut,
  type GroupeType,
} from "@/lib/groupe-types";

export type GroupeTypeFilter = "all" | GroupeType;
export type GroupeStatutFilter = "all" | GroupeStatut;
export type GroupeJuridictionFilter = "all" | GroupeJuridiction;
export type GroupeEtatFilter = "all" | "actif" | "dissous";
/** Valeur du filtre de catégorie pour les groupes sans catégorie. */
export const NO_CATEGORIE = "__none__";

export type CategorieOption = { id: string; nom: string; type: GroupeType };

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  versions: VersionOption[];
  versionFilter: string;
  onVersionChange: (value: string) => void;
  typeFilter: GroupeTypeFilter;
  onTypeChange: (value: GroupeTypeFilter) => void;
  categories: CategorieOption[];
  catFilter: string;
  onCatChange: (value: string) => void;
  statutFilter: GroupeStatutFilter;
  onStatutChange: (value: GroupeStatutFilter) => void;
  juridictionFilter: GroupeJuridictionFilter;
  onJuridictionChange: (value: GroupeJuridictionFilter) => void;
  etatFilter: GroupeEtatFilter;
  onEtatChange: (value: GroupeEtatFilter) => void;
  sort: SortOrder;
  onSortChange: (value: SortOrder) => void;
  showPanel: boolean;
  onTogglePanel: () => void;
  resultCount: number;
};

/** Barre de filtres de la vue Groupes : même présentation que celle des personnages. */
export default function GroupeFilterBar({
  query,
  onQueryChange,
  versions,
  versionFilter,
  onVersionChange,
  typeFilter,
  onTypeChange,
  categories,
  catFilter,
  onCatChange,
  statutFilter,
  onStatutChange,
  juridictionFilter,
  onJuridictionChange,
  etatFilter,
  onEtatChange,
  sort,
  onSortChange,
  showPanel,
  onTogglePanel,
  resultCount,
}: Props) {
  const activeFilterCount = [
    versionFilter !== "all",
    typeFilter !== "all",
    statutFilter !== "all",
    juridictionFilter !== "all",
    catFilter !== "all",
    etatFilter !== "all",
  ].filter(Boolean).length;
  const hasActiveFilters = activeFilterCount > 0;

  const resetAll = () => {
    onVersionChange("all");
    onTypeChange("all");
    onEtatChange("all");
  };

  // Les sous-filtres dépendent du type choisi : statut pour les groupes, catégories pour les autres.
  const categoriesOfType = categories.filter((c) => c.type === typeFilter);
  const showCategories =
    typeFilter !== "all" && CATEGORIE_TYPES.includes(typeFilter);
  const activeVersion = versions.find((v) => v.id === versionFilter);
  const catLabel =
    catFilter === NO_CATEGORIE
      ? "Autres"
      : categories.find((c) => c.id === catFilter)?.nom;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <FilterSearch value={query} onValue={onQueryChange} placeholder="Tape le nom d’un groupe ou d’une entreprise" />
        <FilterToggle open={showPanel} count={activeFilterCount} onClick={onTogglePanel} />
        <SortToggle sort={sort} onChange={onSortChange} />
      </div>

      {showPanel && (
        <FilterPanel>
          {versions.length > 0 && (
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
          )}
          <FilterRow title="Type">
            {GROUPE_TYPES.map((t) => (
              <FilterOption key={t} on={typeFilter === t} onClick={() => onTypeChange(typeFilter === t ? "all" : t)}>
                {GROUPE_TYPE_META[t].plural}
              </FilterOption>
            ))}
          </FilterRow>
          {typeFilter === "GROUPE" && (
            <FilterRow title="Statut">
              {GROUPE_STATUTS.map((s) => (
                <FilterOption key={s} on={statutFilter === s} onClick={() => onStatutChange(statutFilter === s ? "all" : s)}>
                  {GROUPE_STATUT_LABEL[s]}
                </FilterOption>
              ))}
            </FilterRow>
          )}
          {showCategories && (
            <FilterRow title="Catégorie">
              {[...categoriesOfType, { id: NO_CATEGORIE, nom: "Autres" }].map((c) => (
                <FilterOption key={c.id} on={catFilter === c.id} onClick={() => onCatChange(catFilter === c.id ? "all" : c.id)}>
                  {c.nom}
                </FilterOption>
              ))}
            </FilterRow>
          )}
          {typeFilter === "ENTREPRISE" && (
            <FilterRow title="Juridiction">
              {GROUPE_JURIDICTIONS.map((j) => (
                <FilterOption
                  key={j}
                  on={juridictionFilter === j}
                  onClick={() => onJuridictionChange(juridictionFilter === j ? "all" : j)}
                >
                  {GROUPE_JURIDICTION_LABEL[j]}
                </FilterOption>
              ))}
            </FilterRow>
          )}
          <FilterRow title="Activité">
            {(
              [
                ["actif", "Actifs"],
                ["dissous", "Dissous"],
              ] as const
            ).map(([value, label]) => (
              <FilterOption key={value} on={etatFilter === value} onClick={() => onEtatChange(etatFilter === value ? "all" : value)}>
                {label}
              </FilterOption>
            ))}
          </FilterRow>
        </FilterPanel>
      )}

      <FilterSummary
        onReset={hasActiveFilters ? resetAll : undefined}
        count={`${resultCount} groupe${resultCount > 1 ? "s" : ""}`}
      >
        {activeVersion && (
          <FilterChip label={activeVersion.id} color={activeVersion.color} onRemove={() => onVersionChange("all")} />
        )}
        {typeFilter !== "all" && (
          <FilterChip label={GROUPE_TYPE_META[typeFilter].plural} onRemove={() => onTypeChange("all")} />
        )}
        {statutFilter !== "all" && (
          <FilterChip label={GROUPE_STATUT_LABEL[statutFilter]} onRemove={() => onStatutChange("all")} />
        )}
        {juridictionFilter !== "all" && (
          <FilterChip label={GROUPE_JURIDICTION_LABEL[juridictionFilter]} onRemove={() => onJuridictionChange("all")} />
        )}
        {catFilter !== "all" && catLabel && <FilterChip label={catLabel} onRemove={() => onCatChange("all")} />}
        {etatFilter !== "all" && (
          <FilterChip label={etatFilter === "actif" ? "Actifs" : "Dissous"} onRemove={() => onEtatChange("all")} />
        )}
      </FilterSummary>
    </div>
  );
}
