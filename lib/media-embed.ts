// Liens audio / vidéo : plateforme, URL d'intégration (iframe) et miniature.

export type SoundPlatform = "youtube" | "soundcloud" | "spotify" | "other";

export const PLATFORM_STYLE: Record<
  SoundPlatform,
  { label: string; bg: string; fg: string }
> = {
  youtube: { label: "YouTube", bg: "#FF0033", fg: "#FFFFFF" },
  soundcloud: { label: "SoundCloud", bg: "#FF5500", fg: "#FFFFFF" },
  spotify: { label: "Spotify", bg: "#1DB954", fg: "#0E0F12" },
  other: { label: "Lien", bg: "#3A3E47", fg: "#ECECEE" },
};

const safeUrl = (url: string): URL | null => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};

/** Le champ `platform` saisi en admin prime ; sinon on devine depuis l'URL. */
export function detectSoundPlatform(
  url: string,
  platform?: string | null,
): SoundPlatform {
  const p = platform?.toLowerCase().replace(/\s/g, "");
  if (p === "youtube" || p === "soundcloud" || p === "spotify") return p;
  const host = safeUrl(url)?.hostname ?? "";
  if (host.includes("youtube.com") || host === "youtu.be") return "youtube";
  if (host.includes("soundcloud.com")) return "soundcloud";
  if (host.includes("spotify.com")) return "spotify";
  return "other";
}

export function youtubeVideoId(url: string | null | undefined): string | null {
  if (!url) return null;
  const u = safeUrl(url);
  if (!u) return null;
  if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
  if (!u.hostname.includes("youtube.com")) return null;
  const v = u.searchParams.get("v");
  if (v) return v;
  const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/);
  return m?.[1] ?? null;
}

function youtubePlaylistId(url: string): string | null {
  return safeUrl(url)?.searchParams.get("list") ?? null;
}

/**
 * Identité d'un morceau, quelle que soit la forme du lien (youtu.be, ?si=…, /intl-fr/…) :
 * deux fiches avec la même `key` partagent le même son. `needle` = partie toujours présente dans le lien.
 */
export function soundKey(url: string): { key: string; needle: string } {
  const raw = url.trim();
  const yt = youtubeVideoId(raw);
  if (yt) return { key: `youtube:${yt}`, needle: yt };
  const u = safeUrl(raw);
  if (!u) return { key: raw, needle: raw };
  const host = u.hostname.replace(/^(www|m)\./, "");
  if (host.endsWith("spotify.com")) {
    const m = u.pathname.match(/\/(track|album|playlist|episode|artist)\/([A-Za-z0-9]+)/);
    if (m) return { key: `spotify:${m[1]}:${m[2]}`, needle: m[2] };
  }
  const path = u.pathname.replace(/\/+$/, "");
  if (host === "soundcloud.com") return { key: `${host}${path.toLowerCase()}`, needle: path || host };
  return { key: `${host}${path}${u.search}`, needle: host };
}

export type SoundEmbed = { src: string; height: number | "video" };

/** Renvoie l'iframe à afficher pour un son, ou null si la plateforme n'est pas intégrable. */
export function soundEmbed(url: string, platform: SoundPlatform): SoundEmbed | null {
  if (platform === "youtube") {
    const id = youtubeVideoId(url);
    if (id)
      return { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`, height: "video" };
    const list = youtubePlaylistId(url);
    if (list)
      return { src: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}&autoplay=1`, height: "video" };
    return null;
  }
  if (platform === "soundcloud") {
    return {
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&auto_play=true&visual=false&color=%232f6feb`,
      height: 166,
    };
  }
  if (platform === "spotify") {
    const m = safeUrl(url)?.pathname.match(
      /(?:\/intl-[a-z]+)?\/(track|album|playlist|episode|artist)\/([A-Za-z0-9]+)/,
    );
    if (!m) return null;
    return { src: `https://open.spotify.com/embed/${m[1]}/${m[2]}?autoplay=1`, height: 152 };
  }
  return null;
}

export function youtubeThumbnail(url: string | null | undefined): string | null {
  const id = youtubeVideoId(url);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

// ─── Vidéos des créations (edits, best-of) ──────────────────────────────────

const isTiktokHost = (host: string) => host === "tiktok.com" || host.endsWith(".tiktok.com");

/** Lien court TikTok (vm.tiktok.com/…, vt.tiktok.com/…, tiktok.com/t/…) : sans ID de vidéo, à résoudre. */
export function isTiktokShortUrl(url: string | null | undefined): boolean {
  const u = url ? safeUrl(url) : null;
  if (!u) return false;
  const host = u.hostname.toLowerCase();
  return host === "vm.tiktok.com" || host === "vt.tiktok.com" || (isTiktokHost(host) && u.pathname.startsWith("/t/"));
}

/** ID d'une vidéo TikTok depuis un lien complet (tiktok.com/@pseudo/video/123…). */
export function tiktokVideoId(url: string | null | undefined): string | null {
  const u = url ? safeUrl(url) : null;
  if (!u || !isTiktokHost(u.hostname.toLowerCase())) return null;
  const m = u.pathname.match(/\/(?:video|photo|embed(?:\/v2)?|player\/v1)\/(\d{8,})/);
  return m?.[1] ?? null;
}

export type VideoEmbed = { src: string; vertical: boolean };

/** Iframe de lecture d'une création vidéo, ou null si le lien n'est pas intégrable. */
export function videoEmbed(url: string | null | undefined): VideoEmbed | null {
  if (!url) return null;
  const tiktok = tiktokVideoId(url);
  if (tiktok)
    return { src: `https://www.tiktok.com/player/v1/${tiktok}?autoplay=1&rel=0&music_info=0&description=0`, vertical: true };
  const yt = youtubeVideoId(url);
  if (yt)
    return { src: `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1`, vertical: safeUrl(url)?.pathname.startsWith("/shorts/") ?? false };
  return null;
}

// ─── Source d'une rediffusion (YouTube, Twitch, Kick…) ───────────────────────

export type VideoSource = { label: string; color: string };

const VIDEO_SOURCES: { match: (host: string) => boolean; source: VideoSource }[] = [
  { match: (h) => h.endsWith("youtube.com") || h === "youtu.be", source: { label: "YouTube", color: "#FF0033" } },
  { match: (h) => h.endsWith("twitch.tv"), source: { label: "Twitch", color: "#9146FF" } },
  { match: (h) => h.endsWith("kick.com"), source: { label: "Kick", color: "#53FC18" } },
  { match: (h) => h.endsWith("tiktok.com"), source: { label: "TikTok", color: "#25F4EE" } },
  { match: (h) => h.endsWith("dailymotion.com") || h === "dai.ly", source: { label: "Dailymotion", color: "#3B8BFF" } },
  { match: (h) => h.endsWith("vimeo.com"), source: { label: "Vimeo", color: "#1AB7EA" } },
  { match: (h) => h === "x.com" || h.endsWith("twitter.com"), source: { label: "X", color: "#ECECEE" } },
  { match: (h) => h.endsWith("facebook.com") || h === "fb.watch", source: { label: "Facebook", color: "#4C8DF6" } },
  { match: (h) => h.endsWith("instagram.com"), source: { label: "Instagram", color: "#E1306C" } },
];

/** Plateforme d'une rediffusion, déduite de l'URL ; pour un site inconnu, son nom de domaine. */
export function videoSource(url: string): VideoSource {
  const host = (safeUrl(url)?.hostname ?? "").toLowerCase().replace(/^www\./, "");
  const known = VIDEO_SOURCES.find((s) => s.match(host));
  if (known) return known.source;
  return { label: host || "Lien", color: "#A3A8B3" };
}
