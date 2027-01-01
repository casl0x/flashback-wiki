"use client";

import { getInitials } from "@/app/_composents/characters/CharacterCard";
import { FALLBACK_COLOR } from "@/app/_composents/v3/ui";
import { readable, textOn } from "@/lib/color";
import type { Groupe, Version } from "@/lib/db";
import { LIEN_META, LIEN_TYPES, lienLabelFor, type GroupeLienView, type LienType } from "@/lib/groupe-lien-kinds";
import { GROUPE_STATUT_LABEL, GROUPE_TYPE_META, groupeHref } from "@/lib/groupe-types";
import { ORGA, layoutOrganigramme } from "@/lib/organigramme";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useMemo, useState } from "react";

const kindOf = (g: Groupe) =>
  (g.statut && GROUPE_STATUT_LABEL[g.statut]) || GROUPE_TYPE_META[g.type].label;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const short = (nom: string) => (nom.length > 20 ? `${nom.slice(0, 19).trimEnd()}…` : nom);

/** Échantillon du trait d'un type de lien, pour la légende. */
function Sample({ type }: { type: LienType }) {
  const m = LIEN_META[type];
  return (
    <svg aria-hidden width={m.sens ? 40 : 32} height={12} className="flex-none">
      <line x1={2} y1={6} x2={30} y2={6} stroke={m.color} strokeWidth={m.width} strokeDasharray={m.dash} strokeLinecap={m.sens ? "round" : "butt"} />
      {m.sens && <path d="M40 6 L30 1 L30 11 Z" fill={m.color} />}
    </svg>
  );
}

function Badge({ groupe, className }: { groupe: Groupe; className?: string }) {
  const c = groupe.color ?? FALLBACK_COLOR;
  return (
    <span
      aria-hidden
      className={cn("flex flex-none items-center justify-center font-display", className)}
      style={{ background: c, color: textOn(c) }}
    >
      {getInitials(groupe.nom)}
    </span>
  );
}

/**
 * Organigramme des relations entre les groupes d'une version : un rond par groupe, un trait par lien,
 * et le détail du groupe choisi à côté. Sur téléphone, seul le détail s'affiche : on passe d'un groupe
 * à l'autre par la liste.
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
    return groupes
      .filter((g) => ids.has(g.id))
      .map((g) => ({ id: g.id, groupe: g, chars: short(g.nom).length, members: (current && g.membersByVersion?.[current]) || 0 }));
  }, [groupes, list, current]);
  const layout = useMemo(() => layoutOrganigramme(nodes, list), [nodes, list]);

  if (!current || liens.length === 0) return null;

  const used = LIEN_TYPES.filter((t) => list.some((l) => l.type === t));
  const activeType = type && used.includes(type) ? type : null;
  const selected = nodes.find((n) => n.id === sel) ?? null;
  const shown = list.filter(
    (l) => (!activeType || l.type === activeType) && (!selected || l.a === selected.id || l.b === selected.id),
  );
  const shownIds = new Set(shown.map((l) => l.id));
  const lit = new Set(shown.flatMap((l) => [l.a, l.b]));
  const focus = !!activeType || !!selected;
  const toggle = (id: string) => setSel(sel === id ? null : id);

  // Détail du groupe choisi : ses liens rangés par type, vus de son côté (« Protège », « Protégé par »).
  const sections = new Map<string, { color: string; rows: { id: string; other: Groupe; note: string | null }[] }>();
  if (selected) {
    for (const t of LIEN_TYPES)
      for (const l of shown.filter((x) => x.type === t)) {
        const label = lienLabelFor(l, selected.id);
        const s = sections.get(label) ?? { color: LIEN_META[t].color, rows: [] };
        s.rows.push({ id: l.id, other: byId.get(l.a === selected.id ? l.b : l.a)!, note: l.note });
        sections.set(label, s);
      }
  }
  const ranking = nodes
    .filter((n) => lit.has(n.id))
    .map((n) => ({ ...n, count: shown.filter((l) => l.a === n.id || l.b === n.id).length }))
    .sort((a, b) => b.count - a.count || a.groupe.nom.localeCompare(b.groupe.nom, "fr"));

  return (
    <section aria-labelledby="orga-h" className="flex flex-col gap-4">
      <h2 id="orga-h" className="h2-v3">
        Organigramme de la {current}
      </h2>

      {list.length === 0 ? (
        <p className="m-0 rounded-md bg-panel p-6 text-soft">Aucun lien entre groupes renseigné pour la {current}.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col rounded-md border border-line lg:bg-deep">
            <svg viewBox={`0 0 ${ORGA.width} ${layout.height}`} className="hidden w-full lg:block" role="group" aria-label={`Réseau des groupes en ${current}`}>
              {layout.traits.map((t) => {
                const m = LIEN_META[list.find((x) => x.id === t.id)!.type];
                return (
                  <g key={t.id} opacity={shownIds.has(t.id) ? 1 : 0.13} className="transition-opacity">
                    <line
                      x1={t.x1}
                      y1={t.y1}
                      x2={t.x2}
                      y2={t.y2}
                      stroke={m.color}
                      strokeWidth={m.width}
                      strokeDasharray={m.dash}
                      strokeLinecap={m.sens ? "round" : "butt"}
                    />
                    {m.sens && (
                      <path d="M5 0 L-11 -7.5 L-11 7.5 Z" fill={m.color} transform={`translate(${t.x2} ${t.y2}) rotate(${t.angle})`} />
                    )}
                  </g>
                );
              })}
              {nodes.map(({ id, groupe: g, members }) => {
                const p = layout.pos.get(id)!;
                const on = selected?.id === id;
                const c = g.color ?? FALLBACK_COLOR;
                return (
                  <g
                    key={id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={on}
                    aria-label={`${g.nom}, ${plural(members, "membre")}`}
                    onClick={() => toggle(id)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      toggle(id);
                    }}
                    opacity={focus && !on && !lit.has(id) ? 0.25 : 1}
                    className="group cursor-pointer outline-none transition-opacity"
                    transform={`translate(${p.x} ${p.y})`}
                  >
                    <circle
                      r={p.r + 6}
                      fill="none"
                      stroke={on ? c : "#FFFFFF"}
                      strokeWidth={3.5}
                      className={on ? undefined : "opacity-0 group-hover:opacity-40 group-focus-visible:opacity-100"}
                    />
                    <circle r={p.r} fill={c} />
                    <text textAnchor="middle" dominantBaseline="central" fontSize={Math.round(p.r * 0.66)} fill={textOn(c)} className="font-display">
                      {getInitials(g.nom)}
                    </text>
                    {/* Le contour sombre garde le nom lisible quand un trait passe derrière. */}
                    <g textAnchor="middle" stroke="#0B0710" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">
                      <text y={p.r + 25} fontSize={17} fontWeight={700} fill="#F4EEFF">
                        {short(g.nom)}
                      </text>
                      <text y={p.r + 45} fontSize={15} fill="#B9ABCF">
                        {plural(members, "membre")}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
            <div role="group" aria-label="Type de lien" className="flex flex-wrap gap-x-1 gap-y-0 px-2 py-2">
              {used.map((t) => {
                const on = activeType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setType(on ? null : t)}
                    className={cn(
                      "inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-3 text-[15px] transition-colors hover:text-foreground",
                      on ? "bg-raise font-semibold text-foreground" : "text-soft",
                    )}
                  >
                    <Sample type={t} />
                    {LIEN_META[t].label}
                  </button>
                );
              })}
            </div>
          </div>

          <aside aria-live="polite" className="flex min-w-0 flex-col gap-5 rounded-md border border-line bg-panel p-5">
            {selected ? (
              <>
                <div className="flex items-center gap-3.5">
                  <Badge groupe={selected.groupe} className="h-14 w-14 rounded-md text-[22px]" />
                  <div className="min-w-0">
                    <h3 className="m-0 wrap-break-word text-[20px] font-bold leading-tight">{selected.groupe.nom}</h3>
                    <p className="m-0 text-[15px] text-soft">
                      {kindOf(selected.groupe)}, {plural(selected.members, "membre")} en {current}
                    </p>
                  </div>
                </div>
                {[...sections].map(([label, s]) => (
                  <div key={label} className="flex flex-col gap-2.5">
                    <h4 className="m-0 text-[15px] font-bold" style={{ color: readable(s.color) }}>
                      {label}
                    </h4>
                    {s.rows.map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        onClick={() => setSel(x.other.id)}
                        className="group flex cursor-pointer flex-col border-l-[3px] py-0.5 pl-3.5 text-left"
                        style={{ borderColor: s.color }}
                      >
                        <strong className="text-[16px] group-hover:underline">{x.other.nom}</strong>
                        {x.note && <span className="text-[15px] leading-snug text-soft">{x.note}</span>}
                      </button>
                    ))}
                  </div>
                ))}
                {sections.size === 0 && <p className="m-0 text-[15px] text-soft">Aucun lien de ce type pour ce groupe.</p>}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                  <Link href={groupeHref(selected.groupe)} className="inline-flex min-h-11 items-center font-bold text-lilac underline underline-offset-4 hover:text-white">
                    Voir la page du groupe
                  </Link>
                  <button type="button" onClick={() => setSel(null)} className="min-h-11 cursor-pointer text-[15px] text-soft hover:text-foreground">
                    Tout afficher
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="m-0 text-[16px] font-semibold">Choisis un groupe pour voir ses liens.</p>
                <ul className="m-0 -mx-2 flex list-none flex-col overflow-y-auto p-0 xl:max-h-130">
                  {ranking.map(({ id, groupe: g, count }) => (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => setSel(id)}
                        className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-md px-2 text-left hover:bg-raise"
                      >
                        <Badge groupe={g} className="h-8 w-8 rounded-full text-[14px]" />
                        <span className="min-w-0 flex-1 truncate text-[16px]">{g.nom}</span>
                        <span className="flex-none text-[15px] text-soft">{plural(count, "lien")}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
