import { LegalPage, LegalSection, MailLink } from "@/app/_composents/legal/LegalPage";
import { CREATOR_RULES } from "@/lib/creator-rules";
import { LEGAL_EDITOR, LEGAL_MIN_AGE } from "@/lib/legal";
import { SITE_NAME } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Conditions d'utilisation – Flashback Wiki",
  description:
    "Règles d'utilisation du Flashback Wiki : comptes, contributions, règles de contenu et modération.",
};

export default function ConditionsUtilisationPage() {
  return (
    <LegalPage
      title="Conditions d'utilisation"
      intro={
        <p>
          Ces conditions s&apos;appliquent à toute personne qui utilise le {SITE_NAME}.
          En créant un compte ou en proposant du contenu, vous les acceptez.
        </p>
      }
    >
      <LegalSection title="Le service">
        <p>
          Le {SITE_NAME} est un wiki communautaire, gratuit et non officiel, sur
          l&apos;univers du serveur Flashback WL. Il est édité par{" "}
          <strong>{LEGAL_EDITOR}</strong>{" "}à titre personnel et n&apos;a aucun lien avec
          l&apos;équipe du serveur (voir les{" "}
          <Link href="/mentions-legales">mentions légales</Link>).
        </p>
        <p>
          Le wiki est fourni tel quel, sans garantie de disponibilité ni
          d&apos;exactitude : les informations sont rédigées par la communauté et peuvent
          contenir des erreurs. Le site, ses fonctionnalités ou ces conditions peuvent
          évoluer à tout moment.
        </p>
      </LegalSection>

      <LegalSection title="Votre compte">
        <ul>
          <li>
            Il faut avoir au moins{" "}<strong>{LEGAL_MIN_AGE} ans</strong>{" "}pour créer un
            compte.
          </li>
          <li>
            Vous êtes responsable de votre compte et de ce qui est publié avec. Un
            compte est personnel : ne le partagez pas et ne vous faites pas passer pour
            quelqu&apos;un d&apos;autre.
          </li>
          <li>
            Vous pouvez supprimer votre compte à tout moment depuis votre{" "}
            <Link href="/profil">profil</Link>.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Vos contributions">
        <p>
          Les membres peuvent proposer des modifications, des images, des options de
          sondage ou des publications créateurs. Les propositions de modification
          sont relues par l&apos;équipe de modération avant d&apos;être publiées.
        </p>
        <p>
          En proposant un contenu, vous confirmez en avoir le droit, et vous autorisez
          le {SITE_NAME} à le publier, le modifier, le corriger et le conserver sur le
          wiki,{" "}<strong>gratuitement et sans limite de durée</strong>. Un texte accepté
          et intégré à une page du wiki y reste, même si vous supprimez votre compte.
        </p>
      </LegalSection>

      <LegalSection title="Règles de contenu">
        <p>Sur le wiki, il est interdit de publier :</p>
        <ul>
          <li>
            des{" "}<strong>informations sur la vie réelle des joueurs</strong>{" "}(nom,
            adresse, visage, etc.) sans leur accord ;
          </li>
          <li>
            du{" "}<strong>contenu inapproprié</strong>{" "}: sexuel, violent ou choquant (le
            site est ouvert dès {LEGAL_MIN_AGE} ans) ;
          </li>
          <li>du contenu offensant, haineux ou discriminatoire ;</li>
          <li>du harcèlement, des menaces ou de l&apos;usurpation d&apos;identité ;</li>
          <li>
            des informations volontairement fausses, ou du vandalisme sur les pages ;
          </li>
          <li>de la publicité ou du spam ;</li>
          <li>du contenu sans rapport avec Flashback WL ;</li>
          <li>du contenu dont vous n&apos;avez pas les droits.</li>
        </ul>
        <p>
          Les{" "}<strong>créateurs</strong>{" "}s&apos;engagent aussi à respecter les règles de
          publication affichées avant chaque publication :
        </p>
        <ul>
          {CREATOR_RULES.map((rule) => (
            <li key={rule}>{rule}.</li>
          ))}
        </ul>
      </LegalSection>

      <LegalSection title="Modération et sanctions">
        <p>
          En cas de non-respect de ces règles, l&apos;équipe de modération peut, selon
          la gravité : refuser ou retirer un contenu, retirer des points ou des badges,
          ou supprimer le compte concerné. Un signalement abusif peut aussi être
          sanctionné.
        </p>
        <p>
          Pour signaler un contenu, utilisez le bouton de signalement ou écrivez à{" "}
          <MailLink />.
        </p>
      </LegalSection>

      <LegalSection title="Contenus de tiers">
        <p>
          Les vidéos, clips, images et musiques présentés sur le wiki restent la
          propriété de leurs auteurs. Un auteur qui souhaite le retrait de son contenu
          peut écrire à{" "}<MailLink />{" "}: il sera retiré rapidement.
        </p>
      </LegalSection>

      <LegalSection title="Données personnelles">
        <p>
          L&apos;utilisation de vos données est décrite dans la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </LegalSection>

      <LegalSection title="Droit applicable">
        <p>
          Ces conditions sont soumises au droit belge. En cas de désaccord, contactez
          d&apos;abord{" "}<MailLink />{" "}pour trouver une solution amiable.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
