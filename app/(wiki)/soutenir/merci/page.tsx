import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Merci ! – Flashback Wiki",
  robots: { index: false },
};

export default function MerciPage() {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-20 text-center">
      <p className="text-[11px] uppercase tracking-[0.22em] text-text-faint">
        Paiement reçu
      </p>
      <h1 className="font-display text-2xl font-bold text-text-primary">
        Merci pour ton soutien 💜
      </h1>
      <p className="text-sm text-text-secondary">
        Ton don aide à garder le wiki en ligne, gratuit et sans publicité.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-lg border border-border px-4 py-2 text-sm text-text-primary transition-colors hover:bg-active"
      >
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
