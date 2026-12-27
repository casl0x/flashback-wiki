import { SUPPORT_URL } from "@/lib/legal";
import { anton } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Soutenir le wiki – Flashback Wiki",
  description:
    "Le Flashback Wiki est gratuit et sans publicité. Un petit soutien aide à payer l'hébergement.",
};

const COSTS = [
  "l'hébergement du site et sa base de données",
  "le stockage des images",
  "la gestion des comptes membres",
  "le nom de domaine",
];

export default function SoutenirPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 sm:px-5">
      <header className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-[0.22em] text-text-faint">
          Soutenir le wiki
        </p>
        <h1
          className={cn(
            anton.className,
            "text-[clamp(28px,5vw,44px)] uppercase leading-none text-text-primary",
          )}
        >
          Un coup de pouce pour le wiki
        </h1>
        <p className="text-sm leading-relaxed text-text-secondary">
          Le wiki est gratuit, sans publicité et maintenu bénévolement. Si tu veux
          aider à le garder en ligne, tu peux faire un petit don, du montant de ton
          choix. C&apos;est totalement facultatif et ne débloque rien sur le site : le
          wiki reste le même pour tout le monde.
        </p>
      </header>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
        {SUPPORT_URL ? (
          <>
            <a
              href={SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-fit items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
            >
              <Heart className="size-4" aria-hidden />
              Soutenir sur Ko-fi
            </a>
            <p className="text-xs text-text-muted">
              Tu seras redirigé vers Ko-fi, qui gère le paiement (carte ou PayPal).
              Pas besoin de créer un compte, et le wiki ne voit jamais tes
              coordonnées bancaires.
            </p>
          </>
        ) : (
          <p className="text-sm text-text-secondary">
            Les dons arrivent bientôt. Merci de ta patience !
          </p>
        )}
      </div>

      <section className="flex flex-col gap-3 border-t border-border pt-6 text-sm leading-relaxed text-text-secondary">
        <h2 className="font-display text-lg font-bold text-text-primary">
          À quoi sert l&apos;argent ?
        </h2>
        <p>Uniquement à couvrir les frais du site :</p>
        <ul className="flex flex-col gap-1 [&_li]:ml-5 [&_li]:list-disc">
          {COSTS.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <p className="text-xs text-text-muted">
          Le wiki est édité par un particulier, pas par une association : les dons ne
          donnent pas droit à une réduction d&apos;impôt. Voir aussi la{" "}
          <Link
            href="/confidentialite"
            className="text-accent-light underline underline-offset-2"
          >
            politique de confidentialité
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
