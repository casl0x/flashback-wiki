"use client";

import { FALLBACK_COLOR, btn, pick } from "@/app/_composents/v3/ui";
import { readable, textOn } from "@/lib/color";
import type { Groupe, Version } from "@/lib/db";
import { LIEN_META, LIEN_TYPES, lienMot, type GroupeLienView, type LienType } from "@/lib/groupe-lien-kinds";
import { GROUPE_STATUT_LABEL, GROUPE_TYPE_META, groupeHref } from "@/lib/groupe-types";
import { ORGA, layoutOrganigramme } from "@/lib/organigramme";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useMemo, useState } from "react";

const kindOf = (g: Groupe) =>
  (g.statut && GROUPE_STATUT_LABEL[g.statut]) || GROUPE_TYPE_META[g.type].label;

/** Carte d'un lien : les deux groupes, le type et la raison. */
function LienCard({ lien, a, b }: { lien: GroupeLienView; a: Groupe; b: Groupe }) {
  const meta = LIEN_META[lien.type];
  const link = (g: Groupe) => (
    <Link href={groupeHref(g)} className="text-foreground underline underline-offset-4 hover:text-lilac">
      {g.nom}
    </Link>
  );
  return (
    <li className="flex flex-col items-start gap-2 rounded-md bg-panel p-4">
      <span className="rounded-sm px-2.5 py-1 text-[14px] font-bold text-ink" style={{ background: meta.color }}>
        {meta.label}
      </span>
      <strong className="text-[18px] leading-snug">
        {link(a)} {lienMot(lien.type)} {link(b)}
      </strong>
      {lien.note && <span className="text-text-secondary">{lien.note}</span>}
    </li>
  );
}

/**
 * Organigramme des relations entre les groupes d'une version. Sur téléphone, le schéma laisse
 * la place à une liste : on choisit un groupe et ses liens s'affichent.
 */
export default function Organigramme({
  groupes,
  liens,
  versions,
  version,
}: {
  groupes: Groupe[];
  liens: GroupeLienView[];
  versions: Version[];
  /** Version choisie dans les filtres ; sinon la version en cours, ou la dernière qui a des liens. */
  version: string | null;
}) {
  const [type, setType] = useState<LienType | null>(null);
  const [sel, setSel] = useState<string | null>(null);

  const withLiens = new Set(liens.map((l) => l.versionId));
  const ordered = [...versions].sort((a, b) => a.ordre - b.ordre);
  const fallback =
    ordered.find((v) => v.enCours && withLiens.has(v.id)) ?? ordered.filter((v) => withLiens.has(v.id)).at(-1);
  const current = version ?? fallback?.id ?? null;

  const byId = useMemo(() => new Map(groupes.map((g) => [g.id, g])), [groupes]);
  const list = useMemo(
    () => liens.filter((l) => l.versionId === current && byId.has(l.a) && byId.has(l.b)),
    [liens, current, byId],
  );
  const nodes = useMemo(() => {
    const ids = new Set(list.flatMap((l) => [l.a, l.b]));
    return groupes.filter((g) => ids.has(g.id));
  }, [groupes, list]);
  const layout = useMemo(() => layoutOrganigramme(nodes, list), [nodes, list]);

  if (!current || liens.length === 0) return null;

  const selected = sel && nodes.some((n) => n.id === sel) ? sel : null;
  const shown = list.filter(
    (l) => (!type || l.type === type) && (!selected || l.a === selected || l.b === selected),
  );
  const shownIds = new Set(shown.map((l) => l.id));
  const lit = new Set(shown.flatMap((l) => [l.a, l.b]));
  const focus = !!type || !!selected;
  const used = LIEN_TYPES.filter((t) => list.some((l) => l.type === t));

  return (
    <section aria-labelledby="orga-h" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="orga-h" className="h2-v3">
          Organigramme de la {current}
        </h2>
        {used.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Type de lien">
            <button type="button" onClick={() => setType(null)} aria-pressed={!type} className={pick(!type)}>
              Tous les liens
            </button>
            {used.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(type === t ? null : t)}
                aria-pressed={type === t}
                className={pick(false)}
                style={
                  type === t
                    ? { background: LIEN_META[t].color, color: "#130D1A" }
                    : { color: LIEN_META[t].color }
                }
              >
                {LIEN_META[t].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {list.length === 0 ? (
        <p className="m-0 rounded-md bg-panel p-6 text-soft">Aucun lien entre groupes renseigné pour la {current}.</p>
      ) : (
        <>
          {/* Écran large : le schéma. */}
          <div className="hidden overflow-x-auto rounded-md bg-panel lg:block">
            <div className="relative mx-auto" style={{ width: ORGA.width, height: layout.height }}>
              {layout.bands.map((b, i) => (
                <div
                  key={b.title}
                  className={cn("absolute inset-x-0", i % 2 === 1 && "bg-raise")}
                  style={{ top: b.y, height: b.height }}
                >
                  <strong className="display absolute left-5 top-3.5 text-[22px]">{b.title}</strong>
                </div>
              ))}
              <svg aria-hidden className="absolute inset-0" width={ORGA.width} height={layout.height}>
                {layout.traits.map((t) => {
                  const l = list.find((x) => x.id === t.id)!;
                  return (
                    <g key={t.id} opacity={shownIds.has(t.id) ? 1 : 0.15}>
                      <path d={t.d} fill="none" stroke={LIEN_META[l.type].color} strokeWidth={5} />
                      {LIEN_META[l.type].sens && (
                        <path
                          d="M0 0 L-24 -13 L-24 13 Z"
                          fill={LIEN_META[l.type].color}
                          transform={`translate(${t.tip.x} ${t.tip.y}) rotate(${t.tip.angle})`}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
              {nodes.map((g) => {
                const p = layout.pos.get(g.id)!;
                const on = selected === g.id;
                const off = focus && !on && !lit.has(g.id);
                const bg = off ? "#4A3D5C" : (g.color ?? FALLBACK_COLOR);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSel(on ? null : g.id)}
                    aria-pressed={on}
                    className={cn(
                      "absolute flex cursor-pointer flex-col justify-center overflow-hidden rounded-md border-4 px-3 text-left transition-transform hover:scale-[1.03]",
                      on ? "border-white" : "border-transparent",
                    )}
                    style={{
                      left: p.x - ORGA.nodeW / 2,
                      top: p.y - ORGA.nodeH / 2,
                      width: ORGA.nodeW,
                      height: ORGA.nodeH,
                      background: bg,
                      color: textOn(bg),
                    }}
                  >
                    <strong className={cn("display line-clamp-2 wrap-break-word", g.nom.length > 16 ? "text-[19px]" : "text-[25px]")}>
                      {g.nom}
                    </strong>
                    <span className="truncate text-[14px] font-semibold">{kindOf(g)}</span>
                  </button>
                );
              })}
              {layout.traits.map((t) => {
                const l = list.find((x) => x.id === t.id)!;
                return (
                  <span
                    key={t.id}
                    className={cn(
                      "pointer-events-none absolute w-24 rounded-sm text-center text-[14px] font-bold leading-7 text-ink",
                      !shownIds.has(t.id) && "opacity-15",
                    )}
                    style={{ left: t.mx - 48, top: t.my - 14, background: LIEN_META[l.type].color }}
                  >
                    {LIEN_META[l.type].label}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Téléphone et tablette : on choisit un groupe. */}
          <div className="flex gap-2 overflow-x-auto pb-2 lg:hidden" role="group" aria-label="Choisir un groupe">
            {nodes.map((g) => {
              const on = selected === g.id;
              const c = g.color ?? FALLBACK_COLOR;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSel(on ? null : g.id)}
                  aria-pressed={on}
                  className={cn(pick(false), "flex-none border-l-[6px]")}
                  style={{ borderColor: c, ...(on ? { background: c, color: textOn(c) } : {}) }}
                >
                  {g.nom}
                </button>
              );
            })}
          </div>

          {selected ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="display text-[28px] sm:text-[32px]" style={{ color: readable(byId.get(selected)!.color ?? FALLBACK_COLOR) }}>
                Les liens de {byId.get(selected)!.nom}
              </h3>
              <span className="flex flex-wrap gap-2.5">
                <Link href={groupeHref(byId.get(selected)!)} className={btn.violet}>
                  Voir la page
                </Link>
                <button type="button" onClick={() => setSel(null)} className={cn(btn.quiet, "cursor-pointer")}>
                  Tout afficher
                </button>
              </span>
            </div>
          ) : (
            <p className="m-0 rounded-md bg-lilac px-5 py-3.5 text-[17px] font-semibold text-ink">
              {"Clique sur un groupe pour voir ses alliés, ses conflits et qui il protège ou fournit."}
            </p>
          )}
          <ul
            className={cn(
              "m-0 grid list-none grid-cols-1 gap-3.5 p-0 md:grid-cols-2 xl:grid-cols-3",
              !selected && "lg:hidden",
            )}
          >
            {shown.map((l) => (
              <LienCard key={l.id} lien={l} a={byId.get(l.a)!} b={byId.get(l.b)!} />
            ))}
          </ul>
          {selected && shown.length === 0 && (
            <p className="m-0 text-soft">Aucun lien de ce type pour ce groupe.</p>
          )}
        </>
      )}
    </section>
  );
}
