"use client";

import { FALLBACK_COLOR, pick } from "@/app/_composents/v3/ui";
import { textOn } from "@/lib/color";
import { LIEN_META, LIEN_TYPES, type LienType } from "@/lib/groupe-lien-kinds";
import Link from "next/link";
import { useState } from "react";

export type GroupeRelation = {
  id: string;
  type: LienType;
  note: string | null;
  nom: string;
  href: string;
  kind: string;
  color: string | null;
  /** « En V5 : alliés », « Déjà le cas en V5 ». */
  before: string | null;
};

/** Relations d'un groupe pour une version : le groupe en tête, une branche par lien. */
export default function GroupeRelations({
  nom,
  color,
  version,
  relations,
}: {
  nom: string;
  color: string;
  version: string;
  relations: GroupeRelation[];
}) {
  const [type, setType] = useState<LienType | null>(null);
  const used = LIEN_TYPES.filter((t) => relations.some((r) => r.type === t));
  const active = type && used.includes(type) ? type : null;
  const shown = relations.filter((r) => !active || r.type === active);

  return (
    <section aria-labelledby="relations-h" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="relations-h" className="h2-v3 m-0">
          Relations en {version}
        </h2>
        {used.length > 1 && (
          <div role="group" aria-label="Type de relation" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!active} onClick={() => setType(null)} className={pick(!active)}>
              Toutes
            </button>
            {used.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={active === t}
                onClick={() => setType(active === t ? null : t)}
                className={pick(false)}
                style={active === t ? { background: LIEN_META[t].color, color: "#130D1A" } : { color: LIEN_META[t].color }}
              >
                {LIEN_META[t].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {relations.length === 0 ? (
        <p className="m-0 text-[17px] text-soft">Aucune relation renseignée en {version}.</p>
      ) : (
        <div>
          <div
            className="flex min-h-18 flex-wrap items-center justify-between gap-x-4 rounded-md px-5 py-3"
            style={{ background: color, color: textOn(color) }}
          >
            <strong className="display wrap-break-word text-[30px] sm:text-[40px]">{nom}</strong>
            <span className="font-bold">
              {shown.length} relation{shown.length > 1 ? "s" : ""}
            </span>
          </div>
          <ul className="m-0 grid list-none grid-cols-1 gap-x-4 p-0 md:grid-cols-2 lg:grid-cols-3">
            {shown.map((r) => {
              const meta = LIEN_META[r.type];
              const bg = r.color ?? FALLBACK_COLOR;
              return (
                <li key={r.id} className="flex flex-col">
                  <span
                    aria-hidden
                    className="ml-10 h-6 border-l-[6px]"
                    style={{ borderColor: meta.color, borderLeftStyle: meta.dashed ? "dashed" : "solid" }}
                  />
                  <span
                    className="ml-4 self-start rounded-sm px-3 py-1 text-[15px] font-bold text-ink"
                    style={{ background: meta.color }}
                  >
                    {meta.label}
                  </span>
                  <span
                    aria-hidden
                    className="ml-10 h-6 border-l-[6px]"
                    style={{ borderColor: meta.color, borderLeftStyle: meta.dashed ? "dashed" : "solid" }}
                  />
                  <Link href={r.href} className="group flex flex-1 flex-col overflow-hidden rounded-md bg-panel text-foreground no-underline">
                    <span className="flex flex-col px-4.5 py-3" style={{ background: bg, color: textOn(bg) }}>
                      <strong className="display wrap-break-word text-[28px] group-hover:underline">{r.nom}</strong>
                      <span className="text-[15px] font-semibold">{r.kind}</span>
                    </span>
                    {(r.note || r.before) && (
                      <span className="flex flex-col gap-1.5 px-4.5 py-4">
                        {r.note && <span className="text-[17px] leading-snug">{r.note}</span>}
                        {r.before && <span className="text-[15px] text-soft">{r.before}</span>}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <Link
        href={`/personnages?vue=groupes&version=${encodeURIComponent(version)}`}
        className="self-start font-bold text-lilac underline underline-offset-4 hover:text-white"
      >
        Voir l’organigramme de tous les groupes
      </Link>
    </section>
  );
}
