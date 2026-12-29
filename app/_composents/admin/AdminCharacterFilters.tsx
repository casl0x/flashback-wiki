"use client";

import CharacterFilterBar, {
  RoleFilter,
  SortOrder,
  VersionOption,
} from "@/app/_composents/characters/CharacterFilterBar";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type Props = {
  versions: VersionOption[];
  resultCount: number;
  /** Filtres « il manque… » (voir MISSING_FILTERS). */
  missingFilters: { key: string; label: string }[];
  currentVersionId: string | null;
};

/** Branche la barre de filtres publique sur les paramètres d'URL (filtrage côté serveur). */
export default function AdminCharacterFilters({
  versions,
  resultCount,
  missingFilters,
  currentVersionId,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [query, setQuery] = useState(sp.get("q") ?? "");
  const [showPanel, setShowPanel] = useState(false);

  const setParams = (changes: Record<string, string>) => {
    const params = new URLSearchParams(sp);
    for (const [key, value] of Object.entries(changes)) {
      if (value && value !== "all") params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    router.replace(`${pathname}?${params}`);
  };
  const setParam = (key: string, value: string) => setParams({ [key]: value });

  const incomplete = sp.get("incomplet") === "1";
  const streamer = sp.get("streamer") === "1";
  const wanted = (sp.get("manque") ?? "").split(",");
  const missing = missingFilters.map((m) => m.key).filter((k) => wanted.includes(k));
  // Activer un filtre « il manque » sans version choisie restreint aussi à la version en cours
  // (on peut ensuite retirer la version pour toutes les voir).
  const setMissing = (changes: Record<string, string>, activating: boolean) =>
    setParams(
      activating && !sp.get("version") && currentVersionId
        ? { ...changes, version: currentVersionId }
        : changes,
    );

  // Un seul router.replace : plusieurs setParam d'affilée partent du même `sp`
  // et seul le dernier serait pris en compte.
  const resetFilters = () => {
    const params = new URLSearchParams(sp);
    ["version", "etat", "role", "incomplet", "manque", "streamer", "page"].forEach((k) => params.delete(k));
    router.replace(`${pathname}?${params}`);
  };

  // Recherche : on attend la fin de la frappe avant de recharger.
  useEffect(() => {
    if (query === (sp.get("q") ?? "")) return;
    const t = setTimeout(() => setParam("q", query.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <CharacterFilterBar
      query={query}
      onQueryChange={setQuery}
      versions={versions}
      versionFilter={sp.get("version") || "all"}
      onVersionChange={(v) => setParam("version", v)}
      etatFilter={sp.get("etat") || "all"}
      onEtatChange={(v) => setParam("etat", v)}
      roleFilter={(sp.get("role") as RoleFilter) || "all"}
      onRoleChange={(v) => setParam("role", v)}
      sort={(sp.get("sort") as SortOrder) || "a→z"}
      onSortChange={(v) => setParam("sort", v === "a→z" ? "" : v)}
      showPanel={showPanel}
      onTogglePanel={() => setShowPanel((v) => !v)}
      resultCount={resultCount}
      onResetFilters={resetFilters}
      extraFilters={[
        {
          title: "Il manque",
          hint: missing.length > 1 ? "les fiches doivent manquer de tout ce qui est coché" : undefined,
          options: [
            {
              key: "incomplet",
              label: "Au moins un élément",
              title: "Sans image, sans joueur ou sans organisation",
              selected: incomplete,
              onToggle: () => setMissing({ incomplet: incomplete ? "" : "1" }, !incomplete),
            },
            ...missingFilters.map((m) => {
              const selected = missing.includes(m.key);
              const next = selected ? missing.filter((k) => k !== m.key) : [...missing, m.key];
              return {
                key: m.key,
                label: m.label,
                selected,
                onToggle: () => setMissing({ manque: next.join(",") }, !selected),
              };
            }),
          ],
        },
        {
          title: "Joueur",
          options: [
            {
              key: "streamer",
              label: "Streamer actif",
              title: "Persos dont le joueur a le badge « Streamer actif »",
              selected: streamer,
              onToggle: () => setParam("streamer", streamer ? "" : "1"),
            },
          ],
        },
      ]}
    />
  );
}
