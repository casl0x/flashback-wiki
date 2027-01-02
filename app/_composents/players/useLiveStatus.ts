"use client";

import type { StreamPlatform } from "@/lib/utils";
import { useCallback, useEffect, useState } from "react";

const REFRESH_INTERVAL_MS = 60_000;

export type LiveStatus = {
  username: string;
  isLive: boolean;
  viewerCount: number;
  gameName: string | null;
  thumbnailUrl: string | null;
  avatarUrl: string | null;
};

/** Interroge /api/twitch-live et /api/kick-live, puis toutes les 60 s. */
export function useLiveStatus() {
  const [twitch, setTwitch] = useState<Map<string, LiveStatus>>(new Map());
  const [kick, setKick] = useState<Map<string, LiveStatus>>(new Map());
  // Passe à true après la première réponse (ou erreur) des deux plateformes.
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => {
    const twitchReq = fetch("/api/twitch-live", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: LiveStatus[] | { error: string }) => {
        if (Array.isArray(data)) setTwitch(new Map(data.map((s) => [s.username, s])));
      })
      .catch(() => {});

    const kickReq = fetch("/api/kick-live", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: LiveStatus[] | { error: string }) => {
        if (Array.isArray(data)) setKick(new Map(data.map((s) => [s.username, s])));
      })
      .catch(() => {});

    Promise.all([twitchReq, kickReq]).then(() => setLoaded(true));
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  return { twitch, kick, loaded };
}

export function liveStatusFor(
  platform: StreamPlatform | null,
  username: string | null,
  twitch: Map<string, LiveStatus>,
  kick: Map<string, LiveStatus>,
): LiveStatus | null {
  if (!platform || !username) return null;
  return (platform === "twitch" ? twitch : kick).get(username) ?? null;
}

/** Aperçu du live à la taille voulue : Twitch donne la largeur et la hauteur dans l'adresse (320x180 par défaut). */
export const livePreview = (url: string, width: number) =>
  url.replace(/-320x180(\.\w+)$/, `-${width}x${Math.round((width * 9) / 16)}$1`);
