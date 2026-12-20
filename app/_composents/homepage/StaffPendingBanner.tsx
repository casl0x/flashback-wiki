"use client";

import { InlineNotice } from "@/app/_composents/notice/InlineNotice";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

/**
 * Bandeau de l'accueil, visible seulement par l'équipe (admins et éditeurs) :
 * nombre de propositions en attente que personne n'a prises, avec un lien vers la file.
 * Chargé côté client pour que l'accueil reste une page statique pour tout le monde.
 */
export default function StaffPendingBanner() {
  const { isSignedIn } = useAuth();
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!isSignedIn) return;
    let cancelled = false;
    const load = () =>
      fetch("/api/admin/pending", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { propositions?: number } | null) => {
          if (!cancelled) setCount(d?.propositions ?? null);
        })
        .catch(() => {});
    load();
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isSignedIn]);

  if (!isSignedIn || !count) return null;

  return (
    <InlineNotice
      tone="warning"
      action={{ label: "Voir les propositions", href: "/admin/moderation?tab=propositions" }}
    >
      {count === 1
        ? "1 proposition attend d’être traitée."
        : `${count} propositions attendent d’être traitées.`}
    </InlineNotice>
  );
}
