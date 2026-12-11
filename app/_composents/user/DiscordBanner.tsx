"use client";

import { DiscordLink } from "@/app/_composents/user/DiscordLink";
import { MessageCircle, X } from "lucide-react";
import { useEffect, useState } from "react";

const STORAGE_KEY = "discord-banner-dismissed";
const INVITE_URL = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;

/**
 * Bannière du profil pour les membres sans compte Discord relié : explique l'intérêt
 * (rôles automatiques sur le serveur) et propose de relier Discord. Masquable.
 */
export function DiscordBanner() {
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);

  if (hidden) return null;

  function dismiss() {
    setHidden(true);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {}
  }

  return (
    <div className="flex items-start gap-3 rounded-[10px] border border-[#3A3E55] bg-[#1A1D2E] px-3.5 py-3 text-[14px] text-[#D5D9F5]">
      <MessageCircle className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="m-0">
          Relie ton compte Discord pour recevoir automatiquement tes rôles sur le
          serveur (membre, badges, joueur lié…).
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <DiscordLink linked={false} />
          {INVITE_URL && (
            <a
              href={INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit rounded-md border border-[#3A3E47] px-2.5 py-1 text-[13px] font-semibold text-[#ECECEE] hover:border-[#6E7380]"
            >
              Rejoindre le serveur
            </a>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Masquer"
        className="flex-none rounded p-1 text-[#9AA0AA] hover:text-[#ECECEE]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
