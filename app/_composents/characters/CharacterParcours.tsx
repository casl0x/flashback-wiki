import { FALLBACK_COLOR } from "@/app/_composents/v3/ui";
import type { EtatVie, ParcoursStep } from "@/lib/character-page";
import { readable, textOn } from "@/lib/color";
import {
  GROUPE_STATUT_LABEL,
  GROUPE_TYPE_META,
  PARCOURS_TYPES,
  groupeHref,
} from "@/lib/groupe-types";
import Link from "next/link";
import SectionTitle from "./SectionTitle";

type Props = { steps: ParcoursStep[]; etatVie: EtatVie };

const NO_VERSION = { id: "?", label: "Version inconnue", color: FALLBACK_COLOR };

/** Un passage : aplat de la couleur du groupe, grade et sections dessous. */
function Step({ s, last }: { s: ParcoursStep; last: string }) {
  const bg = s.groupe.color ?? FALLBACK_COLOR;
  const lines = [
    s.grade,
    ...s.sections.map((x) => (x.grade ? `${x.nom} : ${x.grade}` : x.nom)),
    s.matricule && `Matricule ${s.matricule}`,
    s.note,
  ].filter(Boolean);
  const kind =
    !PARCOURS_TYPES.includes(s.groupe.type) &&
    ((s.groupe.statut && GROUPE_STATUT_LABEL[s.groupe.statut]) || GROUPE_TYPE_META[s.groupe.type].label);
  return (
    <Link
      href={groupeHref(s.groupe)}
      className="flex min-h-17 flex-1 flex-col justify-center gap-0.5 rounded-md px-3.5 py-3 no-underline transition-[filter] hover:brightness-110"
      style={{ background: bg, color: textOn(bg) }}
    >
      <strong className="wrap-break-word text-[16px] leading-tight">{s.groupe.nom}</strong>
      {lines.map((l, i) => (
        <span key={i} className="wrap-break-word text-[14px] font-medium leading-snug">
          {l}
        </span>
      ))}
      {(kind || s.groupe.dissous || s.actuel) && (
        <span className="text-[13px] font-medium leading-snug">
          {[kind, s.groupe.dissous && "dissous", s.actuel && last].filter(Boolean).join(", ")}
        </span>
      )}
    </Link>
  );
}

/** Parcours du perso : une colonne par version, les métiers au-dessus et les groupes en dessous. */
export default function CharacterParcours({ steps, etatVie }: Props) {
  if (steps.length === 0) return null;
  const last = etatVie === "EN_VIE" ? "actuel" : "dernier";
  const versions = [...new Map(steps.map((s) => [s.version?.id ?? "?", s.version ?? NO_VERSION])).values()];
  const rows = [
    { label: "Métier", items: steps.filter((s) => PARCOURS_TYPES.includes(s.groupe.type)) },
    { label: "Groupe", items: steps.filter((s) => !PARCOURS_TYPES.includes(s.groupe.type)) },
  ].filter((r) => r.items.length > 0);
  const at = (items: ParcoursStep[], id: string) => items.filter((s) => (s.version?.id ?? "?") === id);

  return (
    <section aria-labelledby="parcours-h" className="flex flex-col gap-5">
      <SectionTitle id="parcours-h">Son parcours</SectionTitle>

      <div className="hidden overflow-x-auto sm:block">
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `72px repeat(${versions.length}, minmax(150px, 1fr))` }}
        >
          <span />
          {versions.map((v) => (
            <span
              key={v.id}
              title={v.label}
              className="border-b-[6px] pb-1 font-display text-[28px] leading-none"
              style={{ borderColor: v.color, color: readable(v.color) }}
            >
              {v.id}
            </span>
          ))}
          {rows.map((r) => (
            <div key={r.label} className="contents">
              <span className="self-center text-[15px] text-soft">{r.label}</span>
              {versions.map((v) => (
                <div key={v.id} className="flex min-w-0 flex-col gap-2">
                  {at(r.items, v.id).map((s) => (
                    <Step key={s.key} s={s} last={last} />
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <ol className="m-0 flex list-none flex-col gap-3 p-0 sm:hidden">
        {versions.map((v) => (
          <li key={v.id} className="flex gap-3 border-l-[6px] pl-3" style={{ borderColor: v.color }}>
            <span className="w-9 flex-none font-display text-[26px] leading-none" style={{ color: readable(v.color) }}>
              {v.id}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              {at(steps, v.id).map((s) => (
                <Step key={s.key} s={s} last={last} />
              ))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
