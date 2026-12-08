"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const EVERY_MS = 15_000;

/**
 * Garde toute l'admin à jour sans recharger la page. Toutes les 15 s (onglet visible seulement)
 * et dès que l'onglet reprend le focus, on demande au serveur une empreinte légère de la base ;
 * si elle a changé (action d'un autre admin, nouvelle proposition…), on redemande le rendu serveur.
 * Les champs en cours de saisie et les panneaux ouverts gardent leur contenu.
 */
export default function AdminLiveRefresh() {
  const router = useRouter();
  const last = useRef<string | null>(null);

  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const res = await fetch("/api/admin/live", { cache: "no-store" });
        if (!res.ok) return;
        const { stamp } = (await res.json()) as { stamp: string };
        if (last.current !== null && stamp !== last.current) router.refresh();
        last.current = stamp;
      } catch {
        // Réseau coupé : on réessaiera au prochain tour.
      } finally {
        busy = false;
      }
    };
    check();
    const timer = setInterval(check, EVERY_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [router]);

  return null;
}
