// app/onboarding/page.tsx
"use client";

import Image from "next/image";
import Link from "next/link";
import { useSession } from "@clerk/nextjs";
import { useState } from "react";
import { PSEUDO_MAX } from "@/lib/pseudo-rules";
import { completeOnboarding } from "./action";

export default function OnboardingPage() {
  const { session } = useSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pseudo, setPseudo] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  async function handleSubmit() {
    if (!pseudo.trim()) {
      setError("Le pseudo est obligatoire.");
      return;
    }
    if (!acceptTerms) {
      setError("Tu dois accepter les conditions d'utilisation pour continuer.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await completeOnboarding({ pseudo: pseudo.trim(), acceptTerms });
      if (res.error) {
        setError(res.error);
        setLoading(false);
        return;
      }

      // Le middleware lit onboardingComplete dans le jeton de session : on force
      // son renouvellement, puis navigation complète (pas de cache de routeur).
      await session?.reload();
      await session?.getToken({ skipCache: true });
      await new Promise((r) => setTimeout(r, 1500)); // propagation du jeton
      window.location.href = "/profil";
    } catch (err) {
      console.error(err);
      setError("Une erreur est survenue, réessaie.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-6">
          <Image
            src="/brand/logo-icon.svg"
            alt=""
            aria-hidden
            width={32}
            height={32}
            className="rounded-lg shrink-0"
          />
          <span className="font-display font-bold text-[17px] tracking-widest text-text-primary">
            FLASH<span className="text-accent-light">BACK</span>
          </span>
        </div>

        <div className="bg-card border border-border rounded-xl p-6">
          <p className="text-[9px] font-medium text-text-muted uppercase tracking-widest mb-1">
            Bienvenue
          </p>

          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
          >
            <h1 className="text-text-primary font-display font-bold text-lg">
              Crée ton profil
            </h1>

            <div>
              <label className="block text-[11px] font-medium text-text-secondary mb-1.5">
                Choisis ton pseudo
              </label>
              <input
                type="text"
                value={pseudo}
                onChange={(e) => setPseudo(e.target.value)}
                placeholder="Ton pseudo"
                maxLength={PSEUDO_MAX}
                className="w-full rounded-md border border-border bg-elevated px-3 py-2 text-[13px] text-text-primary placeholder-text-muted outline-none focus:border-accent transition-colors"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-relaxed text-text-secondary">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent"
              />
              <span>
                J&apos;ai au moins 13 ans et j&apos;accepte les{" "}
                <Link href="/conditions-utilisation" target="_blank" className="text-accent-light underline hover:text-text-primary">
                  conditions d&apos;utilisation
                </Link>
                . J&apos;ai lu la{" "}
                <Link href="/confidentialite" target="_blank" className="text-accent-light underline hover:text-text-primary">
                  politique de confidentialité
                </Link>
                .
              </span>
            </label>

            {error && <p className="text-[12px] text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={loading || !acceptTerms}
              className="w-full rounded-md bg-accent py-2.5 text-[13px] font-medium text-white hover:bg-accent/90 transition-colors disabled:opacity-50"
            >
              {loading ? "..." : "Terminer"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
