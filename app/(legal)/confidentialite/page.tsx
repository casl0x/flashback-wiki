import { LegalPage, LegalSection, MailLink } from "@/app/_composents/legal/LegalPage";
import { LEGAL_EDITOR, LEGAL_MIN_AGE } from "@/lib/legal";
import { SITE_NAME } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Politique de confidentialité – Flashback Wiki",
  description:
    "Quelles données le Flashback Wiki collecte, pourquoi, chez quels prestataires, et comment exercer vos droits (RGPD).",
};

const PROVIDERS = [
  {
    name: "Vercel",
    role: "Hébergement du site, statistiques de visite anonymes (sans cookie)",
    place: "États-Unis",
    url: "https://vercel.com/legal/privacy-policy",
  },
  {
    name: "Clerk",
    role: "Création de compte et connexion",
    place: "États-Unis",
    url: "https://clerk.com/legal/privacy",
  },
  {
    name: "Neon",
    role: "Base de données du wiki (profils, propositions, votes…)",
    place: "Union européenne ou États-Unis",
    url: "https://neon.com/privacy-policy",
  },
  {
    name: "Cloudinary",
    role: "Stockage des images envoyées (propositions, publications créateurs)",
    place: "États-Unis",
    url: "https://cloudinary.com/privacy",
  },
  {
    name: "Stripe",
    role: "Paiement des dons facultatifs (page Soutenir le wiki)",
    place: "Irlande (Union européenne) et États-Unis",
    url: "https://stripe.com/fr-be/privacy",
  },
  {
    name: "Discord",
    role: "Connexion via Discord, ajout au serveur et attribution de rôles par notre bot, réception des retours (bugs, suggestions)",
    place: "États-Unis",
    url: "https://discord.com/privacy",
  },
];

export default function ConfidentialitePage() {
  return (
    <LegalPage
      title="Politique de confidentialité"
      intro={
        <p>
          Cette page explique quelles données personnelles le {SITE_NAME} collecte,
          pourquoi, avec qui elles sont partagées, combien de temps elles sont gardées
          et comment exercer vos droits, conformément au Règlement général sur la
          protection des données (RGPD).
        </p>
      }
    >
      <LegalSection title="Responsable du traitement">
        <p>
          Le responsable du traitement est{" "}<strong>{LEGAL_EDITOR}</strong>, éditeur du
          site, particulier résidant en Belgique. Pour toute question ou demande :{" "}
          <MailLink />.
        </p>
      </LegalSection>

      <LegalSection title="Visiteurs sans compte">
        <p>
          Vous pouvez consulter le wiki sans compte. Dans ce cas, nous ne collectons
          que :
        </p>
        <ul>
          <li>
            les{" "}<strong>statistiques de visite</strong>{" "}de Vercel Web Analytics, anonymes
            et sans cookie (pages vues, pays, type d&apos;appareil). Elles servent
            notamment au classement des pages les plus consultées ;
          </li>
          <li>
            les{" "}<strong>journaux techniques</strong>{" "}de l&apos;hébergeur (adresse IP,
            navigateur, page demandée), conservés peu de temps pour la sécurité et le
            bon fonctionnement du site ;
          </li>
          <li>
            un{" "}<strong>identifiant anonyme de vote</strong>{" "}(cookie{" "}<code>poll_vid</code>
            ) si vous votez à un sondage sans être connecté, pour éviter les votes
            multiples ;
          </li>
          <li>
            le contenu d&apos;un{" "}<strong>retour</strong>{" "}(bug ou suggestion) si vous en
            envoyez un, avec le pseudo Discord que vous choisissez d&apos;indiquer. Ce
            retour est transmis sur notre serveur Discord. Votre adresse IP sert
            seulement à limiter le nombre d&apos;envois par jour et n&apos;est pas
            enregistrée.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Dons">
        <p>
          Si vous faites un don depuis la page{" "}
          <Link href="/soutenir">Soutenir le wiki</Link>, le paiement se fait sur une
          page hébergée par{" "}<strong>Stripe</strong>. C&apos;est Stripe qui collecte
          vos coordonnées de paiement, votre adresse e-mail et, si besoin, votre
          adresse de facturation. Le wiki ne reçoit jamais vos données bancaires.
        </p>
        <p>
          L&apos;éditeur voit seulement, dans son espace Stripe, le montant, la date,
          le nom et l&apos;adresse e-mail indiqués lors du paiement. Ces informations
          ne sont pas reliées à votre compte sur le wiki. Elles sont traitées pour
          exécuter le paiement et conservées le temps exigé par les obligations
          légales de Stripe et de l&apos;éditeur (comptabilité, lutte contre la
          fraude).
        </p>
      </LegalSection>

      <LegalSection title="Membres avec un compte">
        <p>Si vous créez un compte, nous traitons en plus :</p>
        <ul>
          <li>
            <strong>Compte :</strong>{" "}adresse e-mail, et si vous vous connectez avec
            Discord, votre identifiant, pseudo et avatar Discord (gérés par Clerk) ;
          </li>
          <li>
            <strong>Profil :</strong>{" "}pseudo, bio, couleur de bannière, liens vers vos
            réseaux, réglages de visibilité, fiche joueur liée si un admin l&apos;a
            validée ;
          </li>
          <li>
            <strong>Activité :</strong>{" "}propositions de modification (et leurs images),
            échanges avec la modération, votes et options proposées aux sondages,
            favoris, likes, publications créateurs, signalements, notifications, points
            et badges.
          </li>
        </ul>
        <p>
          Votre profil public (pseudo, bio, badges, statistiques, favoris) est visible
          par tous si vous le laissez public. Vous pouvez le masquer depuis votre
          profil.
        </p>
      </LegalSection>

      <LegalSection title="Pourquoi nous utilisons ces données">
        <ul>
          <li>
            <strong>Faire fonctionner votre compte et le wiki participatif</strong>{" "}
            (connexion, profil, propositions, modération, points, notifications) : c&apos;est
            nécessaire pour fournir le service que vous demandez en créant un compte
            (exécution des{" "}
            <Link href="/conditions-utilisation">conditions d&apos;utilisation</Link>).
          </li>
          <li>
            <strong>Vous ajouter au serveur Discord</strong>{" "}et vous attribuer des rôles
            selon vos badges, quand vous vous inscrivez avec Discord : vous l&apos;acceptez
            lors de la connexion Discord.
          </li>
          <li>
            <strong>Sécurité, lutte contre les abus et statistiques anonymes</strong>{" "}:
            intérêt légitime de l&apos;éditeur à protéger le site et à savoir quelles
            pages sont utiles.
          </li>
        </ul>
        <p>
          Vos données ne sont jamais vendues, ni utilisées pour de la publicité.
        </p>
      </LegalSection>

      <LegalSection title="Prestataires et transferts hors de l'Union européenne">
        <p>Le site s&apos;appuie sur les prestataires suivants :</p>
        <ul>
          {PROVIDERS.map((p) => (
            <li key={p.name}>
              <strong>{p.name}</strong>{" "}({p.place}) : {p.role}.{" "}
              <a href={p.url} target="_blank" rel="noopener noreferrer">
                Sa politique de confidentialité
              </a>
            </li>
          ))}
        </ul>
        <p>
          Certains de ces prestataires sont situés aux États-Unis. Ces transferts sont
          encadrés par le cadre de protection des données UE–États-Unis (Data Privacy
          Framework) ou par les clauses contractuelles types de la Commission
          européenne.
        </p>
        <p>
          Les lecteurs YouTube, Twitch, Spotify et SoundCloud intégrés au wiki ne se
          chargent que lorsque vous cliquez dessus. À ce moment, ces plateformes
          reçoivent votre adresse IP et peuvent déposer leurs propres cookies, selon
          leurs politiques. Les miniatures de vidéos sont affichées depuis les serveurs
          de ces plateformes.
        </p>
      </LegalSection>

      <LegalSection title="Durée de conservation">
        <ul>
          <li>
            Les données de votre compte (profil, propositions, y compris refusées,
            votes, likes, favoris, signalements, notifications) sont conservées{" "}
            <strong>tant que votre compte existe</strong>.
          </li>
          <li>
            Quand vous{" "}<strong>supprimez votre compte</strong>, ces données et les
            images que vous avez envoyées sont supprimées définitivement. Les textes
            déjà acceptés et intégrés aux pages du wiki restent en ligne (voir les{" "}
            <Link href="/conditions-utilisation">conditions d&apos;utilisation</Link>),
            sans lien avec votre compte.
          </li>
          <li>
            Le cookie de vote anonyme expire au bout d&apos;un an.
          </li>
          <li>
            Les retours envoyés sur Discord restent dans le salon de modération ; vous
            pouvez demander leur suppression par e-mail.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Cookies et stockage local">
        <p>Le site n&apos;utilise que des cookies nécessaires à son fonctionnement :</p>
        <ul>
          <li>
            les{" "}<strong>cookies de connexion de Clerk</strong>, qui vous gardent
            connecté ;
          </li>
          <li>
            le cookie{" "}<strong><code>poll_vid</code></strong>{" "}(1 an), qui empêche de
            voter plusieurs fois à un sondage sans compte.
          </li>
        </ul>
        <p>
          Le site garde aussi quelques informations dans votre navigateur (stockage
          local), qui ne nous sont pas envoyées : brouillons de propositions et de
          création de personnage, dernières annonces et nouveautés vues, filtres de
          recherche.
        </p>
        <p>
          Il n&apos;y a ni cookie publicitaire, ni cookie de mesure d&apos;audience :
          c&apos;est pourquoi aucune bannière de consentement n&apos;est affichée.
        </p>
      </LegalSection>

      <LegalSection title="Âge minimum">
        <p>
          Il faut avoir au moins{" "}<strong>{LEGAL_MIN_AGE} ans</strong>{" "}pour créer un
          compte, ce qui correspond à l&apos;âge du consentement numérique en Belgique.
        </p>
      </LegalSection>

      <LegalSection title="Vos droits">
        <p>
          Vous pouvez à tout moment demander l&apos;accès à vos données, leur
          rectification, leur suppression, leur portabilité, la limitation de leur
          traitement, ou vous opposer à leur traitement.
        </p>
        <ul>
          <li>
            La plupart des informations se modifient directement depuis votre{" "}
            <Link href="/profil">profil</Link>, où vous pouvez aussi{" "}
            <strong>supprimer votre compte</strong>.
          </li>
          <li>
            Pour toute autre demande, écrivez à{" "}<MailLink />. Nous répondons dans un
            délai d&apos;un mois.
          </li>
        </ul>
        <p>
          Si vous estimez que vos droits ne sont pas respectés, vous pouvez déposer une
          plainte auprès de l&apos;
          <a
            href="https://www.autoriteprotectiondonnees.be"
            target="_blank"
            rel="noopener noreferrer"
          >
            Autorité de protection des données
          </a>{" "}
          (Belgique), ou de l&apos;autorité de votre pays.
        </p>
      </LegalSection>

      <LegalSection title="Modifications">
        <p>
          Cette politique peut évoluer avec le site. La date de dernière mise à jour
          est indiquée en haut de la page.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
