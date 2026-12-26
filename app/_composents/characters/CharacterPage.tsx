import { MentionText } from "@/app/_composents/MentionText";
import { InlineNotice } from "@/app/_composents/notice/InlineNotice";
import ProposalBar from "@/app/_composents/proposal/ProposalBar";
import ProposalPanel from "@/app/_composents/proposal/ProposalPanel";
import {
  ProposalProvider,
  type ProposalInitial,
} from "@/app/_composents/proposal/ProposalProvider";
import ProposeEditButton from "@/app/_composents/proposal/ProposeEditButton";
import type { CharacterPageData } from "@/lib/character-page";
import { PARCOURS_TYPES } from "@/lib/groupe-types";
import { splitDescription } from "@/lib/utils";
import { Lock, Skull } from "lucide-react";
import { Suspense } from "react";
import ActeurSwitch from "./ActeurSwitch";
import { OtherCharacters, PlayerPanel } from "./CharacterAside";
import CharacterContributors from "./CharacterContributors";
import CharacterHero from "./CharacterHero";
import CharacterParcours from "./CharacterParcours";
import CharacterRelations from "./CharacterRelations";
import CharacterSounds from "./CharacterSounds";
import { CharacterUserNotices } from "./CharacterUserNotices";
import OwnCharacterEditor from "./OwnCharacterEditor";
import { RediffusionRow, RediffusionRowFallback } from "./RediffusionRow";
import SectionTitle from "./SectionTitle";

/** Valeurs de départ du mode proposition : ce que la fiche affiche aujourd'hui. */
function toProposalInitial(c: CharacterPageData): ProposalInitial {
  const parts = splitDescription(c.description);
  // Le parcours de la fiche, de chaque côté, pour situer les passages proposés.
  const toExisting = (st: CharacterPageData["parcours"][number]) => ({
    key: st.key,
    groupe: st.groupe.nom,
    version: st.version,
    actuel: st.actuel,
    detail: [st.grade, st.sections.map((x) => (x.grade ? `${x.nom} › ${x.grade}` : x.nom)).join(", "), st.note]
      .filter(Boolean)
      .join(" · "),
  });
  return {
    description: c.description ?? "",
    parcours: {
      metier: c.parcours.filter((st) => PARCOURS_TYPES.includes(st.groupe.type)).map(toExisting),
      groupe: c.parcours.filter((st) => !PARCOURS_TYPES.includes(st.groupe.type)).map(toExisting),
    },
    values: {
      nom: c.nom,
      role: c.role ?? "",
      etatVie: c.etatVie,
      joueur: c.player?.pseudo ?? "",
      versionId: c.versions.at(-1)?.id ?? "",
      lienReddif: "",
      histoire: parts.histoire,
      prison: parts.prison,
      mort: parts.mort,
    },
    current: {},
  };
}

/** Fiche personnage (refonte), sans le header du site. */
export default function CharacterPage({
  c,
  isOwner = false,
}: {
  c: CharacterPageData;
  isOwner?: boolean;
}) {
  const parts = splitDescription(c.description);
  const histoire = parts.histoire;
  const prison = parts.prison.trim();
  const cause = parts.mort.trim();
  const firstName = c.nom.split(/\s+/)[0];

  return (
    <ProposalProvider characterId={c.id} initial={toProposalInitial(c)}>
    <div className="min-h-full bg-[#0E0F12] text-[15px] leading-normal text-[#ECECEE]">
      <CharacterHero c={c} />

      <div className="mx-auto flex max-w-295 flex-wrap items-start gap-8 px-4 pb-16 pt-8 sm:px-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-7">
          <ActeurSwitch acteurs={c.acteurs} />

          <CharacterUserNotices characterId={c.id} />

          <ProposalPanel />

          {isOwner && (
            <OwnCharacterEditor
              characterId={c.id}
              initial={{
                description: c.description ?? "",
                imageUrl: c.imageUrl,
                lienReddifs: c.lienReddifs,
                sounds: c.sounds.map((s) => ({
                  id: s.id,
                  titre: s.titre,
                  artiste: s.artiste,
                  url: s.url,
                })),
              }}
            />
          )}

          {c.lienReddifs.length === 0 && !c.description && (
            <InlineNotice
              tone="info"
              action={{
                render: (
                  <ProposeEditButton
                    triggerLabel="propose-la"
                    triggerClassName="font-semibold underline text-[#8AB4FF]"
                  />
                ),
              }}
            >
              Cette fiche n’a pas de source. Si tu as un clip ou un live,
            </InlineNotice>
          )}

          {(histoire.trim() || prison || cause) && (
            <section
              aria-labelledby="histoire-h"
              className="flex flex-col gap-3"
            >
              <SectionTitle id="histoire-h">Histoire</SectionTitle>
              {histoire.trim() && (
                <p className="m-0 whitespace-pre-wrap wrap-break-word text-[16px] leading-relaxed text-[#D5D7DD]">
                  <MentionText
                    text={histoire.replace(/\r\n?/g, "\n").replace(/\\n/g, "\n")}
                  />
                </p>
              )}
              {prison && (
                <aside className="mt-1 rounded-lg border border-[#2A3A5E] border-l-4 border-l-[#3B5BA5] bg-[#101725] px-4 py-3">
                  <div className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.06em] text-[#8AB4FF]">
                    <Lock className="h-3.5 w-3.5" aria-hidden />
                    Motif de l’incarcération
                  </div>
                  <p className="m-0 whitespace-pre-wrap wrap-break-word text-[15px] leading-relaxed text-[#D5DDEE]">
                    <MentionText text={prison} />
                  </p>
                </aside>
              )}
              {cause && (
                <aside className="mt-1 rounded-lg border border-[#5A2A2D] border-l-4 border-l-[#E5484D] bg-[#1E1214] px-4 py-3">
                  <div className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.06em] text-[#FF8A8E]">
                    <Skull className="h-3.5 w-3.5" aria-hidden />
                    Cause de la mort
                  </div>
                  <p className="m-0 whitespace-pre-wrap wrap-break-word text-[15px] leading-relaxed text-[#E8D5D6]">
                    <MentionText text={cause} />
                  </p>
                </aside>
              )}
            </section>
          )}

          <CharacterParcours steps={c.parcours} etatVie={c.etatVie} />

          <CharacterRelations c={c} />

          {c.lienReddifs.length > 0 && (
            <section
              aria-labelledby="reddifs-h"
              className="flex flex-col gap-3"
            >
              <SectionTitle id="reddifs-h">Rediffusions</SectionTitle>
              <div className="flex flex-col gap-2">
                {c.lienReddifs.map((reddif, i) => {
                  const props = {
                    url: reddif.url,
                    titre: reddif.titre,
                    index: i,
                    total: c.lienReddifs.length,
                    firstName,
                  };
                  return (
                    <Suspense
                      key={`${reddif.url}-${i}`}
                      fallback={<RediffusionRowFallback {...props} />}
                    >
                      <RediffusionRow {...props} />
                    </Suspense>
                  );
                })}
              </div>
            </section>
          )}

          <CharacterSounds sounds={[...c.sounds, ...c.featSounds]} character={{ id: c.id, nom: c.nom }} />
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          {c.player && <PlayerPanel player={c.player} />}
          {c.player && <OtherCharacters player={c.player} />}
          <div className="flex justify-center rounded-lg border border-dashed border-[#3A3E47] p-3">
            <ProposeEditButton />
          </div>
        </aside>

        {/* Pleine largeur, sous les deux colonnes : tout en bas de la fiche. */}
        <div className="w-full">
          <Suspense fallback={null}>
            <CharacterContributors characterId={c.id} />
          </Suspense>
        </div>
      </div>
      <ProposalBar />
    </div>
    </ProposalProvider>
  );
}
