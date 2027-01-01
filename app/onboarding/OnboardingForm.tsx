"use client";

import { btn } from "@/app/_composents/v3/ui";
import Link from "next/link";
import { useSession } from "@clerk/nextjs";
import { useState } from "react";
import { PSEUDO_MAX } from "@/lib/pseudo-rules";
import { completeOnboarding } from "./action";

export function OnboardingForm() {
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
    <form
      className="flex w-full max-w-110 flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit();
      }}
    >
      <h1 className="display m-0 text-[44px]">Crée ton profil</h1>

      <label className="flex flex-col gap-2 text-[16px] font-bold">
        Choisis ton pseudo
        <input
          type="text"
          value={pseudo}
          onChange={(e) => setPseudo(e.target.value)}
          placeholder="Ton pseudo"
          maxLength={PSEUDO_MAX}
          className="h-13 w-full rounded-md border border-line bg-panel px-4 text-[17px] font-normal text-foreground outline-none placeholder:text-soft focus:border-lilac"
        />
      </label>

      <label className="flex cursor-pointer items-start gap-3 text-[16px] leading-relaxed">
        <input
          type="checkbox"
          checked={acceptTerms}
          onChange={(e) => setAcceptTerms(e.target.checked)}
          className="mt-0.5 h-5.5 w-5.5 shrink-0 cursor-pointer accent-violet"
        />
        <span>
          J&apos;ai au moins 13 ans et j&apos;accepte les{" "}
          <Link href="/conditions-utilisation" target="_blank" className="text-lilac underline underline-offset-4">
            conditions d&apos;utilisation
          </Link>
          . J&apos;ai lu la{" "}
          <Link href="/confidentialite" target="_blank" className="text-lilac underline underline-offset-4">
            politique de confidentialité
          </Link>
          .
        </span>
      </label>

      {error && (
        <p role="alert" className="m-0 text-[16px] font-semibold text-[#FF9AA0]">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading || !acceptTerms} className={btn.violet}>
        {loading ? "Création…" : "Terminer"}
      </button>
    </form>
  );
}
