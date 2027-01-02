"use client";

import { useProposal } from "@/app/_composents/proposal/ProposalProvider";
import ProposeEditButton from "@/app/_composents/proposal/ProposeEditButton";
import BackLink from "@/app/_composents/ui/BackLink";
import { FavoriteButton } from "@/app/_composents/user/FavoriteButton";
import { FALLBACK_COLOR, posterSize } from "@/app/_composents/v3/ui";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import { textOn } from "@/lib/color";
import type { CharacterPageData, ParcoursStep } from "@/lib/character-page";
import { GROUPE_STATUT_LABEL, PARCOURS_TYPES, groupeHref } from "@/lib/groupe-types";
import { cn } from "@/lib/utils";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ETAT_BADGE } from "./etat-badge";

const stepDetail = (s: ParcoursStep) =>
  s.grade ?? (s.sections.length ? s.sections.map((x) => x.nom).join(", ") : null);

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-[14px] text-soft">{label}</dt>
      <dd className="m-0 wrap-break-word text-[17px] font-bold leading-snug sm:text-[19px]">{children}</dd>
    </div>
  );
}

function StepFact({ steps }: { steps: ParcoursStep[] }) {
  return (
    <span className="flex flex-col gap-1">
      {steps.map((s) => (
        <span key={s.key}>
          {stepDetail(s) && `${stepDetail(s)}, `}
          <Link href={groupeHref(s.groupe)} className="underline decoration-2 underline-offset-4 hover:text-lilac">
            {s.groupe.nom}
          </Link>
          {(s.matricule || s.groupe.dissous || s.groupe.statut) && (
            <span className="block text-[14px] font-medium text-soft">
              {[
                s.groupe.statut && GROUPE_STATUT_LABEL[s.groupe.statut],
                s.matricule && `matricule ${s.matricule}`,
                s.groupe.dissous && "groupe dissous",
              ]
                .filter(Boolean)
                .join(", ")}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

/**
 * En-tête de la fiche : aplat de la couleur de la version choisie, nom en affiche et photo.
 * Le choix de version montre ce que le perso faisait à ce moment-là.
 */
export default function CharacterHero({ c }: { c: CharacterPageData }) {
  const last = c.versions.at(-1);
  const [vid, setVid] = useState(last?.id ?? null);
  const { editing } = useProposal();
  const version = c.versions.find((v) => v.id === vid) ?? last;
  const isLast = !version || version.id === last?.id;
  const color = version?.color || FALLBACK_COLOR;
  const ink = textOn(color);
  const light = ink !== "#FFFFFF";
  const firstName = c.nom.split(/\s+/)[0];
  // « Murphy " Tag " Wilder » : sans les espaces, les guillemets restent collés au surnom.
  const title = c.nom.replace(/"\s*([^"]+?)\s*"/g, '"$1"');
  const dead = c.etatVie === "MORT";

  // Dernière version : passages actuels de la fiche. Sinon, ceux de la version choisie.
  const ofVersion = c.parcours.filter((s) => s.version?.id === version?.id);
  const legal = isLast ? c.currentLegal : ofVersion.filter((s) => PARCOURS_TYPES.includes(s.groupe.type));
  const illegal = isLast ? c.currentIllegal : ofVersion.filter((s) => !PARCOURS_TYPES.includes(s.groupe.type));
  const lead = [...illegal, ...legal][0];
  const leadDetail = lead && stepDetail(lead);

  const etatLabel = c.etat === "EN_VIE" ? "En vie" : ETAT_BADGE[c.etat].label;

  return (
    <>
      <section
        aria-label="En-tête du personnage"
        className="transition-colors duration-300"
        style={{ background: color, color: ink }}
      >
        <div className="wrap-v3 grid grid-cols-1 gap-x-8 lg:min-h-155 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="flex min-w-0 flex-col items-start pb-7 pt-5 lg:pb-12 lg:pt-8">
            <div className="relative z-10 flex flex-wrap items-center gap-x-5 gap-y-2">
              <BackLink
                href="/personnages"
                className="inline-flex min-h-11 items-center gap-1.5 font-bold no-underline hover:underline"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden />
                Retour
              </BackLink>
              {c.versions.length > 1 && (
                <div role="group" aria-label="Version" className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 hidden font-semibold sm:inline">Voir {firstName} en</span>
                  {c.versions.map((v) => {
                    const on = v.id === version?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={on}
                        title={v.label}
                        onClick={() => setVid(v.id)}
                        className={cn(
                          "min-h-11 min-w-13 cursor-pointer rounded-md border-2 px-3 font-display text-[19px]",
                          on && "bg-ink",
                        )}
                        style={{ borderColor: on ? "#130D1A" : ink, color: on ? v.color || FALLBACK_COLOR : ink }}
                      >
                        {v.id}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <h1 className="poster-title mb-0 mt-6 max-w-full lg:mt-auto lg:pt-8" style={posterSize(title, 196, 0.41)}>{title}</h1>
            {lead && (
              <p className="m-0 mt-4 max-w-140 text-[19px] font-semibold leading-snug sm:text-[22px]">
                {leadDetail ? `${leadDetail}, ${lead.groupe.nom}` : lead.groupe.nom}
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-2.5 lg:mb-auto">
              <FavoriteButton kind="CHARACTER" targetId={c.id} />
              <ProposeEditButton
                triggerLabel={editing ? "Quitter la modification" : "Modifier la fiche"}
                triggerClassName={cn(
                  "inline-flex min-h-12 cursor-pointer items-center justify-center rounded-md border-2 px-5 text-[16px] font-bold",
                  light ? "border-ink hover:bg-ink hover:text-foreground" : "border-white hover:bg-white hover:text-ink",
                )}
              />
            </div>
          </div>

          {c.imageUrl ? (
            // Photo entière, jamais coupée : beaucoup sont des captures horizontales où le perso n'est pas au milieu.
            <div className="relative -mx-4 flex min-h-[50vw] justify-center sm:mx-0 sm:min-h-0 lg:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cloudinaryUrl(c.imageUrl, "w_1600,h_1400,c_limit,q_auto")}
                alt={`Portrait de ${c.nom}`}
                className={cn(
                  "block h-auto max-h-[120vw] w-full object-contain sm:max-h-130 lg:absolute lg:inset-0 lg:h-full lg:max-h-none",
                  dead && "grayscale",
                )}
              />
            </div>
          ) : (
            <div
              aria-hidden
              className="hidden select-none items-end justify-end overflow-hidden font-display text-[420px] uppercase leading-[0.8] opacity-15 lg:flex"
            >
              {initials(c.nom)}
            </div>
          )}
        </div>
      </section>

      <div className="bg-deep">
        <dl className="wrap-v3 m-0 grid grid-cols-2 gap-x-6 gap-y-5 py-6 lg:grid-cols-4">
          <Fact label="État">
            {etatLabel}
            {c.role && (
              <span className="block text-[14px] font-medium text-soft">{c.role === "civil" ? "Civil" : "Illégal"}</span>
            )}
          </Fact>
          <Fact label={legal.length > 1 ? "Métiers" : "Métier"}>{legal.length ? <StepFact steps={legal} /> : "Aucun"}</Fact>
          <Fact label="Groupe">{illegal.length ? <StepFact steps={illegal} /> : "Aucun"}</Fact>
          <Fact label="Joué par">
            {c.player ? (
              <Link
                href={`/joueurs/${c.player.id}`}
                className="underline decoration-2 underline-offset-4 hover:text-lilac"
              >
                {c.player.pseudo}
              </Link>
            ) : (
              "Joueur inconnu"
            )}
          </Fact>
        </dl>
      </div>
    </>
  );
}
