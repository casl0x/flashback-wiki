"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Garde la file de modération à jour sans recharger la page : on redemande les données au serveur
 * à intervalle régulier (onglet visible seulement) et dès que l'onglet reprend le focus.
 * Les champs en cours de saisie gardent leur contenu : seul le rendu serveur est rafraîchi.
 */
export function AutoRefresh({ everyMs = 20_000 }: { everyMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = setInterval(refresh, everyMs);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, everyMs]);

  return null;
}
