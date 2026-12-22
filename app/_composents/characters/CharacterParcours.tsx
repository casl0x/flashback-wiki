import type { EtatVie, ParcoursStep } from "@/lib/character-page";
import {
  GROUPE_STATUT_LABEL,
  GROUPE_TYPE_META,
  PARCOURS_TYPES,
  groupeHref,
} from "@/lib/groupe-types";
import Link from "next/link";
import { textOn } from "./CharacterHero";
import SectionTitle from "./SectionTitle";

type Props = { steps: ParcoursStep[]; etatVie: EtatVie };

/** Parcours du perso, version par version : métiers (entreprises, services publics) et groupes (gangs, orgas…). */
export default function CharacterParcours({ steps, etatVie }: Props) {
  if (steps.length === 0) return null;
  const jobs = steps.filter((s) => PARCOURS_TYPES.includes(s.groupe.type));
  const groupes = steps.filter((s) => !PARCOURS_TYPES.includes(s.groupe.type));
  // Deux listes avec un sous-titre seulement quand les deux existent ; sinon une seule, comme avant.
  const both = jobs.length > 0 && groupes.length > 0;

  return (
    <section aria-labelledby="parcours-h" className="flex flex-col gap-3.5">
      <SectionTitle id="parcours-h">Parcours</SectionTitle>
      {both ? (
        <>
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-[12px] font-bold uppercase tracking-[0.08em] text-[#9AA0AA]">
              Métiers
            </h3>
            <StepList steps={jobs} etatVie={etatVie} />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-[12px] font-bold uppercase tracking-[0.08em] text-[#9AA0AA]">
              Groupes
            </h3>
            <StepList steps={groupes} etatVie={etatVie} />
          </div>
        </>
      ) : (
        <StepList steps={steps} etatVie={etatVie} />
      )}
    </section>
  );
}

function StepList({ steps, etatVie }: Props) {
  const lastLabel = etatVie === "EN_VIE" ? "actuel" : "dernier";
  return (
      <ol className="m-0 list-none rounded-[10px] border border-[#23262D] bg-[#15171B] px-4 py-4 sm:px-5">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          const detail = [
            s.grade,
            s.matricule,
            s.note,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <li
              key={s.key}
              className={`relative flex items-start gap-3.5 ${last ? "" : "pb-4"}`}
            >
              {!last && (
                <span
                  aria-hidden
                  className="absolute bottom-0 left-5.25 top-6.5 w-0.5 bg-[#2C3038]"
                />
              )}
              <span
                className="flex h-6 w-11 flex-none items-center justify-center rounded text-[12px] font-bold"
                style={{
                  background: s.version?.color ?? "#3A3E47",
                  color: textOn(s.version?.color ?? "#3A3E47"),
                }}
                title={s.version?.label}
              >
                {s.version?.id ?? "—"}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 rounded-[3px]"
                    style={{ background: s.groupe.color ?? "#6E7380" }}
                  />
                  <Link
                    href={groupeHref(s.groupe)}
                    className="text-[16px] font-bold text-[#ECECEE] hover:underline"
                  >
                    {s.groupe.nom}
                  </Link>
                  {!PARCOURS_TYPES.includes(s.groupe.type) && (
                    <span className="rounded-full border border-[#2C3038] px-2 py-px text-[11px] font-semibold text-[#9AA0AA]">
                      {(s.groupe.statut && GROUPE_STATUT_LABEL[s.groupe.statut]) ||
                        GROUPE_TYPE_META[s.groupe.type].label}
                    </span>
                  )}
                  {s.groupe.dissous && (
                    <span className="text-[12px] text-[#9AA0AA]">
                      (dissous)
                    </span>
                  )}
                  {s.actuel && (
                    <span className="rounded-full bg-[#11281C] px-2 py-px text-[11px] font-bold text-[#6EE7A0]">
                      {lastLabel}
                    </span>
                  )}
                </span>
                {detail && (
                  <span className="text-[13px] text-[#9AA0AA]">{detail}</span>
                )}
                {s.sections.length > 0 && (
                  <span className="mt-0.5 flex flex-wrap gap-1.5">
                    {s.sections.map((sc) => (
                      <span
                        key={sc.nom}
                        className="rounded-full px-2 py-px text-[11px] font-bold"
                        style={{
                          background: sc.color ?? "#3A3E47",
                          color: textOn(sc.color ?? "#3A3E47"),
                        }}
                      >
                        {sc.grade ? `${sc.nom} · ${sc.grade}` : sc.nom}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
  );
}
