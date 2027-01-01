import { btn } from "@/app/_composents/v3/ui";
import { SUPPORT_URL } from "@/lib/legal";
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
  { label: "L'hébergement et la base de données", color: "#F5B83D" },
  { label: "Le stockage des images", color: "#F2704F" },
  { label: "Les comptes des membres", color: "#5CC08B" },
  { label: "Le nom de domaine", color: "#4FB0DC" },
];

export default function SoutenirPage() {
  return (
    <main className="bg-lilac text-ink">
      <div className="wrap-v3 grid items-center gap-x-16 gap-y-12 py-12 lg:min-h-[640px] lg:grid-cols-[1.25fr_1fr] lg:py-16">
        <div className="flex flex-col items-start gap-6">
          <h1 className="display m-0 text-[clamp(52px,7.4vw,112px)]">Un coup de pouce pour le wiki</h1>
          <p className="m-0 max-w-150 text-[19px] leading-relaxed">
            Le wiki est gratuit, sans publicité et tenu par des bénévoles. Un don est facultatif, du
            montant de ton choix, et ne débloque rien : le wiki reste le même pour tout le monde.
          </p>
          {SUPPORT_URL ? (
            <a
              href={SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(btn.ink, "min-h-14 px-6 text-[18px]")}
            >
              <Heart className="size-5" aria-hidden />
              Soutenir sur Ko-fi
            </a>
          ) : (
            <p className="m-0 font-bold">Les dons arrivent bientôt. Merci de ta patience !</p>
          )}
          <p className="m-0 max-w-165 text-[16px] leading-relaxed">
            Ko-fi gère le paiement, par carte ou PayPal, sans compte à créer. Le wiki ne voit jamais
            tes coordonnées bancaires. Il est édité par un particulier, les dons ne donnent donc pas
            droit à une réduction d&apos;impôt. Le détail est dans la{" "}
            <Link href="/confidentialite" className="font-bold text-ink underline underline-offset-4">
              politique de confidentialité
            </Link>
            .
          </p>
        </div>
        <section aria-labelledby="couts" className="flex flex-col gap-3">
          <h2 id="couts" className="display m-0 text-[40px]">
            Ce que ça paie
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {COSTS.map((c) => (
              <li
                key={c.label}
                className="rounded-md px-5 py-5 text-[18px] font-bold"
                style={{ background: c.color }}
              >
                {c.label}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
