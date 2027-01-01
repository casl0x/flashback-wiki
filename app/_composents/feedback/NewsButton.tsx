"use client";

import ChangelogDialog from "@/app/_composents/changelog/ChangelogDialog";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

const SEEN_KEY = "news-last-seen";

function readSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** Bouton « Nouveautés » du header : ouvre la frise (annonces du site + modifs du wiki). */
export default function NewsButton() {
  // Date de la dernière annonce du site : le point bleu ne concerne que celles-ci.
  const [newest, setNewest] = useState(0);
  const [seen, setSeen] = useState(0);

  useEffect(() => {
    setSeen(readSeen());
    fetch("/api/changelog?type=site", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d: { createdAt: string }[]) => {
        if (Array.isArray(d) && d[0]) setNewest(new Date(d[0].createdAt).getTime());
      })
      .catch(() => {});
  }, []);

  function markSeen() {
    if (!newest) return;
    try {
      localStorage.setItem(SEEN_KEY, String(newest));
    } catch {}
    setSeen(newest);
  }

  return (
    <ChangelogDialog
      onOpen={markSeen}
      trigger={(open) => (
        <button
          type="button"
          onClick={open}
          aria-label="Nouveautés"
          className="relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-[15px] font-semibold text-soft transition-colors hover:bg-raise hover:text-foreground sm:px-2"
        >
          <Sparkles className="h-5 w-5" aria-hidden />
          <span className="sm:hidden">Nouveautés</span>
          {newest > seen && (
            <span
              aria-hidden
              className="absolute right-1 top-1.5 h-2 w-2 rounded-full bg-[#7C3AED]"
            />
          )}
        </button>
      )}
    />
  );
}
