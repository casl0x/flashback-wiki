import { LegalPage, LegalSection, MailLink } from "@/app/_composents/legal/LegalPage";
import { LEGAL_EDITOR } from "@/lib/legal";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Mentions légales – Flashback Wiki",
  description: "Éditeur, hébergeur et contact du Flashback Wiki.",
};

export default function MentionsLegalesPage() {
  return (
    <LegalPage title="Mentions légales">
      <LegalSection title="Éditeur du site">
        <p>
          Le site{" "}<strong>{SITE_NAME}</strong>{" "}({SITE_URL}) est un projet personnel et
          non commercial, édité par{" "}<strong>{LEGAL_EDITOR}</strong>, particulier résidant
          en Belgique. Il n&apos;affiche aucune publicité et ne propose aucun
          abonnement. Les visiteurs peuvent faire un{" "}
          <Link href="/soutenir">don facultatif</Link>, sans contrepartie, qui sert
          uniquement à couvrir les frais du site. Ces dons ne donnent pas droit à une
          réduction d&apos;impôt.
        </p>
        <p>
          Contact :{" "}<MailLink />
        </p>
      </LegalSection>

      <LegalSection title="Hébergement">
        <p>
          Le site est hébergé par{" "}<strong>Vercel Inc.</strong>, 440 N Barranca Ave #4133,
          Covina, CA 91723, États-Unis (
          <a href="https://vercel.com" target="_blank" rel="noopener noreferrer">
            vercel.com
          </a>
          ).
        </p>
        <p>
          La base de données est hébergée par Neon, les images par
          Cloudinary, et les comptes sont gérés par Clerk. Le détail figure dans la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </LegalSection>

      <LegalSection title="Site non officiel">
        <p>
          Le {SITE_NAME} est un wiki communautaire{" "}<strong>non officiel</strong>. Il
          n&apos;est ni édité, ni soutenu, ni validé par l&apos;équipe du serveur
          Flashback WL, avec laquelle il n&apos;a aucun lien. Les noms, logos et
          marques cités appartiennent à leurs propriétaires respectifs.
        </p>
      </LegalSection>

      <LegalSection title="Propriété intellectuelle">
        <p>
          Les vidéos, clips, images et musiques présentés sur le wiki restent la
          propriété de leurs auteurs (streamers, créateurs, artistes). Le wiki les
          cite ou les intègre à titre informatif, avec un lien vers la source.
        </p>
        <p>
          Si vous êtes l&apos;auteur d&apos;un contenu et souhaitez qu&apos;il soit
          retiré, écrivez à{" "}<MailLink />{" "}en indiquant la page concernée : il sera
          retiré rapidement.
        </p>
      </LegalSection>

      <LegalSection title="Signaler un contenu">
        <p>
          Pour signaler un contenu illicite ou qui vous concerne, utilisez le bouton
          de signalement présent sur le site ou écrivez à{" "}<MailLink />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
