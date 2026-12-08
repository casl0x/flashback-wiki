"use client";

import { AnnouncementCard } from "@/app/_composents/user/AnnouncementCard";
import { parseAnnouncement } from "@/lib/announcements";
import { useUser } from "@clerk/nextjs";
import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type Announcement = { id: string; message: string; createdAt: string };

const SEEN_KEY = "flashback-last-seen-announcement";
// Pages où une modale gênerait (inscription, connexion).
const HIDDEN_ON = ["/onboarding", "/sign-in", "/sign-up"];

/**
 * Affiche les annonces publiées par l'admin dans une modale centrée, une seule
 * fois par personne : suivi en base (lastSeenAnnouncementAt) pour un compte,
 * dans le navigateur (localStorage) pour un visiteur.
 */
export function AnnouncementModal() {
  const { isLoaded, isSignedIn } = useUser();
  const pathname = usePathname();
  const [items, setItems] = useState<Announcement[]>([]);
  const [cursor, setCursor] = useState(0);

  const hidden = HIDDEN_ON.some((p) => pathname.startsWith(p));
  const open = items.length > 0 && !hidden;

  useEffect(() => {
    if (!isLoaded || hidden) return;

    function check() {
      fetch("/api/announcements/active", { cache: "no-store" })
        .then((r) => r.json())
        .then((list: Announcement[]) => {
          if (!Array.isArray(list)) return;
          let unseen = list;
          if (!isSignedIn) {
            let lastSeen = 0;
            try {
              lastSeen = Number(localStorage.getItem(SEEN_KEY) ?? 0);
            } catch {
              // navigation privée, etc.
            }
            unseen = list.filter((a) => new Date(a.createdAt).getTime() > lastSeen);
          }
          // Ne remplace pas une modale déjà ouverte par une liste identique.
          setItems((prev) =>
            prev.length === unseen.length && prev.every((a, i) => a.id === unseen[i].id)
              ? prev
              : unseen,
          );
        })
        .catch(() => {});
    }

    check();
    const interval = setInterval(check, 60_000);
    return () => clearInterval(interval);
  }, [isLoaded, isSignedIn, hidden]);

  const dismiss = useCallback(() => {
    const latest = Math.max(...items.map((a) => new Date(a.createdAt).getTime()));
    setItems([]);
    setCursor(0);
    if (isSignedIn) {
      fetch("/api/announcements/seen", { method: "POST" }).catch(() => {});
    } else {
      try {
        localStorage.setItem(SEEN_KEY, String(latest));
      } catch {
        // idem
      }
    }
  }, [items, isSignedIn]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismiss]);

  if (!open) return null;

  const current = items[Math.min(cursor, items.length - 1)];

  return (
    // Pas de fermeture au clic sur le fond : une annonce à étapes serait perdue par mégarde.
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Annonce"
        className="relative w-full max-w-md"
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Fermer l’annonce"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-[#9AA0AA] hover:bg-white/10 hover:text-[#ECECEE]"
        >
          <X className="h-4 w-4" />
        </button>
        <AnnouncementCard
          key={current.id}
          data={parseAnnouncement(current.message)}
          onDone={() => {
            if (cursor + 1 < items.length) setCursor(cursor + 1);
            else dismiss();
          }}
        />
      </div>
    </div>
  );
}
