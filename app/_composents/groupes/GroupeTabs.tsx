"use client";

import { pick } from "@/app/_composents/v3/ui";
import { readable, textOn } from "@/lib/color";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";

export type GroupeTab = {
  id: string;
  label: string;
  /** Contenu rendu côté serveur. */
  content: ReactNode;
  /** L'interrupteur « Anciens » concerne les onglets qui listent des membres. */
  members?: boolean;
};

const PARAM = "onglet";

/**
 * Onglets de la page d'un groupe et choix de la version. L'onglet ouvert vit dans l'adresse
 * (?onglet=…) : partageable, et conservé quand on change de version. Les anciens (persos que le joueur
 * ne joue plus, ou partis du groupe) portent la classe `group-data-[anciens=off]/m:hidden` et
 * disparaissent tant que l'interrupteur est éteint.
 */
export default function GroupeTabs({
  tabs,
  versions,
  currentVersion,
  formerCount,
  defaultFormer,
}: {
  tabs: GroupeTab[];
  versions: { id: string; label: string; color?: string }[];
  currentVersion: string;
  formerCount: number;
  /** Allumé d'office quand personne n'est actif (groupe dissous, ancienne version). */
  defaultFormer: boolean;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const tab = tabs.find((t) => t.id === params.get(PARAM)) ?? tabs[0];

  // Choix propre à la version affichée : on repart du réglage par défaut en changeant de version.
  const [former, setFormer] = useState<{ version: string; on: boolean } | null>(null);
  const showFormer = former?.version === currentVersion ? former.on : defaultFormer;

  const hrefWith = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const showSwitch = !!tab.members && formerCount > 0;

  return (
    <div data-anciens={showFormer ? "on" : "off"} className="group/m flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div role="tablist" aria-label="Rubriques" className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              id={`onglet-${t.id}`}
              type="button"
              role="tab"
              aria-selected={t === tab}
              aria-controls="groupe-panneau"
              onClick={() =>
                window.history.replaceState(null, "", hrefWith(PARAM, t === tabs[0] ? null : t.id))
              }
              className={pick(t === tab)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showSwitch && (
            <button
              type="button"
              aria-pressed={showFormer}
              onClick={() => setFormer({ version: currentVersion, on: !showFormer })}
              className={cn(pick(showFormer), "mr-2")}
            >
              {showFormer ? "Anciens affichés" : `Voir les anciens (${formerCount})`}
            </button>
          )}
          {versions.length > 1 && (
            <nav aria-label="Version affichée" className="flex flex-wrap items-center gap-2">
              {versions.map((v) => {
                const on = v.id === currentVersion;
                return (
                  <Link
                    key={v.id}
                    href={hrefWith("v", v.id)}
                    // Sans nouvelle étape dans l'historique : « Retour » quitte le groupe au lieu de changer de version.
                    replace
                    scroll={false}
                    aria-current={on ? "page" : undefined}
                    className={cn(pick(on), v.color && "font-display text-[18px] font-normal")}
                    style={
                      v.color
                        ? on
                          ? { background: v.color, color: textOn(v.color) }
                          : { color: readable(v.color) }
                        : undefined
                    }
                  >
                    {v.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      <div id="groupe-panneau" role="tabpanel" aria-labelledby={`onglet-${tab.id}`}>
        {tab.content}
      </div>
    </div>
  );
}
