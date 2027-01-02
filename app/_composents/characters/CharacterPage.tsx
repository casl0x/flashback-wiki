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
    <div className="min-h-full text-[16px] leading-normal">
      <CharacterHero c={c} />

      <div className="wrap-v3 flex flex-col gap-14 pb-16 pt-10 lg:gap-16 lg:pt-14">
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-12">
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
                    triggerClassName="cursor-pointer font-semibold text-lilac underline underline-offset-4"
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
              className="flex flex-col gap-5"
            >
              <SectionTitle id="histoire-h">Son histoire</SectionTitle>
              {histoire.trim() && (
                <p className="m-0 max-w-[68ch] whitespace-pre-wrap wrap-break-word text-[18px] leading-[1.7]">
                  <MentionText
                    text={histoire.replace(/\r\n?/g, "\n").replace(/\\n/g, "\n")}
                  />
                </p>
              )}
              {prison && (
                <aside className="max-w-[68ch] rounded-md bg-lilac px-5 py-4 text-ink">
                  <div className="mb-1 flex items-center gap-2 font-display text-[22px] uppercase">
                    <Lock className="h-5 w-5" aria-hidden />
                    Motif de l’incarcération
                  </div>
                  <p className="m-0 whitespace-pre-wrap wrap-break-word text-[17px] font-medium leading-relaxed [&_a]:text-ink">
                    <MentionText text={prison} />
                  </p>
                </aside>
              )}
              {cause && (
                <aside className="max-w-[68ch] rounded-md bg-[#FF8A8E] px-5 py-4 text-ink">
                  <div className="mb-1 flex items-center gap-2 font-display text-[22px] uppercase">
                    <Skull className="h-5 w-5" aria-hidden />
                    Cause de la mort
                  </div>
                  <p className="m-0 whitespace-pre-wrap wrap-break-word text-[17px] font-medium leading-relaxed [&_a]:text-ink">
                    <MentionText text={cause} />
                  </p>
                </aside>
              )}
            </section>
          )}

          <CharacterParcours steps={c.parcours} etatVie={c.etatVie} />
        </div>

        <aside className="flex min-w-0 flex-col gap-10">
          {c.player && <PlayerPanel player={c.player} />}
        </aside>
      </div>

          <CharacterRelations c={c} />

          <CharacterSounds sounds={[...c.sounds, ...c.featSounds]} character={{ id: c.id, nom: c.nom }} />

          {c.lienReddifs.length > 0 && (
            <section
              aria-labelledby="reddifs-h"
              className="flex flex-col gap-3"
            >
              <SectionTitle id="reddifs-h">À revoir</SectionTitle>
              <div className="flex flex-col [&>*:last-child]:border-b-0">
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

        {/* En pleine largeur : dans la colonne du joueur, une longue liste repoussait les relations. */}
        {c.player && <OtherCharacters player={c.player} />}

        <Suspense fallback={null}>
          <CharacterContributors characterId={c.id} />
        </Suspense>
      </div>
      <ProposalBar />
    </div>
    </ProposalProvider>
  );
}
