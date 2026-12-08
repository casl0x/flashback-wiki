"use client";

import { MentionText } from "@/app/_composents/MentionText";
import { ANNOUNCEMENT_KINDS, type AnnouncementData } from "@/lib/announcements";
import { anton } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { useState } from "react";

/**
 * Annonce « pas à pas » : une page d'accueil (type, titre, message) puis une page par étape.
 * Sans étape, une seule page. Utilisée par la modale du site et par l'aperçu de l'admin.
 */
export function AnnouncementCard({
  data,
  onDone,
}: {
  data: AnnouncementData;
  onDone: () => void;
}) {
  const kind = ANNOUNCEMENT_KINDS[data.kind];
  const total = data.steps.length + 1;
  const [index, setIndex] = useState(0);
  const i = Math.min(index, total - 1);
  const isLast = i === total - 1;
  const step = i > 0 ? data.steps[i - 1] : null;

  const tint = `${kind.color}1F`;
  const pillLabel = step ? `Étape ${i} sur ${data.steps.length}` : kind.label;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-[#2F333B] bg-[#15171B] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
      <div
        key={i}
        className="flex min-h-80 flex-col items-center gap-3.5 px-6 pb-2 pt-8 text-center announce-rise"
      >
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em]"
          style={{ background: tint, color: kind.color }}
        >
          {pillLabel}
        </span>
        <span
          aria-hidden
          className="flex h-22 w-22 items-center justify-center rounded-full text-[42px]"
          style={{
            background: tint,
            boxShadow: `0 0 0 8px rgba(255,255,255,0.03), 0 0 48px ${kind.color}55`,
          }}
        >
          {step ? step.icon || kind.icon : kind.icon}
        </span>
        <h2
          className={cn(
            anton.className,
            "m-0 text-balance text-[28px] uppercase leading-[1.05] tracking-[0.02em] text-[#ECECEE]",
          )}
        >
          {step ? step.title : data.title}
        </h2>
        <div className="max-h-[38vh] w-full max-w-[38ch] overflow-y-auto">
          <p className="m-0 whitespace-pre-wrap text-left text-[14.5px] leading-relaxed text-[#C4C7CF]">
            <MentionText text={step ? step.text : data.intro} links />
          </p>
        </div>
      </div>

      <div className="grid gap-3.5 px-5 pb-5 pt-3">
        {total > 1 && (
          <div className="flex justify-center gap-2" role="tablist" aria-label="Étapes">
            {Array.from({ length: total }, (_, n) => (
              <button
                key={n}
                type="button"
                role="tab"
                aria-label={n === 0 ? "Introduction" : `Étape ${n}`}
                aria-current={n === i}
                onClick={() => setIndex(n)}
                className={cn(
                  "h-2 rounded-full p-0 transition-all",
                  n === i ? "w-6 bg-[#2F6FEB]" : "w-2 bg-[#2F333B] hover:bg-[#4A4E58]",
                )}
              />
            ))}
          </div>
        )}
        <div className="flex gap-2.5">
          {i > 0 && (
            <button
              type="button"
              onClick={() => setIndex(i - 1)}
              className="min-h-11 rounded-[10px] border border-[#2F333B] px-5 text-[14px] font-semibold text-[#C4C7CF] hover:border-[#4A4E58] hover:text-[#ECECEE]"
            >
              Retour
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={() => (isLast ? onDone() : setIndex(i + 1))}
            className="min-h-11 flex-1 rounded-[10px] bg-[#2F6FEB] px-4 text-[14px] font-bold text-white hover:bg-[#4A82F0]"
          >
            {isLast ? "J'ai compris" : "Suivant"}
          </button>
        </div>
      </div>
    </div>
  );
}
