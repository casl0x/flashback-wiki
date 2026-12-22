"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";

export type GroupeTab = {
  id: string;
  label: string;
  /** Contenu rendu côté serveur ; avec plusieurs vues (Grades / Sections), une bascule s'affiche. */
  views: { id: string; label: string; content: ReactNode }[];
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
  accent,
  formerCount,
  defaultFormer,
}: {
  tabs: GroupeTab[];
  versions: { id: string; label: string }[];
  currentVersion: string;
  accent: string;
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
  const [viewId, setViewId] = useState<string | null>(null);
  const view = tab.views.find((v) => v.id === viewId) ?? tab.views[0];

  const hrefWith = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const showSwitch = !!tab.members && formerCount > 0;

  return (
    <div data-anciens={showFormer ? "on" : "off"} className="group/m flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-[#23262D]">
        <div role="tablist" aria-label="Rubriques" className="flex gap-6 sm:gap-8">
          {tabs.map((t) => (
            <button
              key={t.id}
              id={`onglet-${t.id}`}
              type="button"
              role="tab"
              aria-selected={t === tab}
              aria-controls="groupe-panneau"
              onClick={() =>
                window.history.replaceState(
                  null,
                  "",
                  hrefWith(PARAM, t === tabs[0] ? null : t.id),
                )
              }
              className={cn(
                "-mb-px min-h-11 cursor-pointer border-b-2 text-[16px] font-bold transition-colors",
                t === tab
                  ? "text-[#ECECEE]"
                  : "border-transparent text-[#8D93A0] hover:text-[#ECECEE]",
              )}
              style={t === tab ? { borderColor: accent } : undefined}
            >
              {t.label}
            </button>
          ))}
        </div>

        {versions.length > 1 && (
          <nav
            aria-label="Version affichée"
            className="order-first flex w-full flex-wrap items-center gap-x-1 text-[14px] text-[#8D93A0] sm:order-none sm:w-auto"
          >
            <span className="mr-1">Version affichée :</span>
            {versions.map((v) => (
              <Link
                key={v.id}
                href={hrefWith("v", v.id)}
                scroll={false}
                aria-current={v.id === currentVersion ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center px-2",
                  v.id === currentVersion ? "font-bold text-[#ECECEE]" : "hover:text-[#ECECEE]",
                )}
              >
                {v.label}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {(tab.views.length > 1 || showSwitch) && (
        <div className="flex flex-wrap items-center gap-3">
          {tab.views.length > 1 && (
            <div role="group" aria-label="Affichage" className="flex gap-2">
              {tab.views.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={v === view}
                  onClick={() => setViewId(v.id)}
                  className={cn(
                    "min-h-9 rounded-md border px-3.5 text-[13px] font-bold",
                    v === view
                      ? "border-[#ECECEE] bg-[#ECECEE] text-[#0E0F12]"
                      : "border-[#3A3E47] text-[#C4C7CF] hover:border-[#6E7380]",
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}
          {showSwitch && (
            <button
              type="button"
              role="switch"
              aria-checked={showFormer}
              onClick={() => setFormer({ version: currentVersion, on: !showFormer })}
              className="ml-auto flex min-h-9 items-center gap-2 rounded-md border border-[#3A3E47] px-3 text-[13px] font-bold text-[#C4C7CF] hover:border-[#6E7380]"
            >
              <span
                aria-hidden
                className={cn(
                  "relative h-4.5 w-8 rounded-full transition-colors",
                  showFormer ? "bg-[#2F6FEB]" : "bg-[#3A3E47]",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-all",
                    showFormer ? "left-4" : "left-0.5",
                  )}
                />
              </span>
              Anciens ({formerCount})
            </button>
          )}
        </div>
      )}

      <div id="groupe-panneau" role="tabpanel" aria-labelledby={`onglet-${tab.id}`}>
        {view.content}
      </div>
    </div>
  );
}
