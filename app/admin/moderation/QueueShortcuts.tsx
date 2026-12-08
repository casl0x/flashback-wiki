"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** J / K : passer à l'élément suivant / précédent de la file (hors champs de saisie). */
export function QueueShortcuts({ upHref, downHref }: { upHref: string | null; downHref: string | null }) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      const key = e.key.toLowerCase();
      const href = key === "j" ? downHref : key === "k" ? upHref : null;
      if (href) {
        e.preventDefault();
        router.push(href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, upHref, downHref]);
  return null;
}
