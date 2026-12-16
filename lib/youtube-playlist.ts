import "server-only";

/**
 * Accès à l'API YouTube Data v3 pour la playlist des musiques du wiki.
 *
 * Variables d'environnement :
 *  - YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET : client OAuth Google de type « Application Web »,
 *    avec comme URI de redirection autorisée `<site>/api/admin/youtube/callback`
 *  - YOUTUBE_REFRESH_TOKEN : obtenu une fois via « Connecter le compte YouTube » dans l'admin
 *  - YOUTUBE_PLAYLIST_ID (facultatif) : identifiant de la playlist. Sans lui, la playlist est
 *    retrouvée par son titre (YOUTUBE_PLAYLIST_TITLE, défaut ci-dessous) ou créée si besoin.
 *    Les liens d'invitation des playlists collaboratives portent un code court qui n'est pas l'ID.
 *
 * Quota gratuit : 10 000 unités/jour. Lire la playlist coûte 1 unité par page de 50,
 * un ajout coûte 50 unités (≈ 200 ajouts par jour).
 */

const API = "https://www.googleapis.com/youtube/v3";

const DEFAULT_PLAYLIST_TITLE = "Flashback wiki Playlist";

export const YOUTUBE_STATE_COOKIE = "yt_oauth_state";

/** Adresse de retour OAuth, à déclarer telle quelle dans le client Google. */
export const youtubeRedirectUri = (origin: string) => `${origin}/api/admin/youtube/callback`;

export class YoutubeError extends Error {
  constructor(
    message: string,
    readonly reason: string | null,
    readonly status: number,
  ) {
    super(message);
  }
  /** Quota du jour épuisé : réessayer demain (remise à zéro à minuit, heure du Pacifique). */
  get quotaExceeded() {
    return this.reason === "quotaExceeded" || this.reason === "dailyLimitExceeded" || this.reason === "rateLimitExceeded";
  }
}

export function youtubeConfig() {
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
  const refreshToken = process.env.YOUTUBE_REFRESH_TOKEN;
  const playlistId = process.env.YOUTUBE_PLAYLIST_ID?.trim() || null;
  const playlistTitle = process.env.YOUTUBE_PLAYLIST_TITLE?.trim() || DEFAULT_PLAYLIST_TITLE;
  if (!clientId || !clientSecret || !refreshToken) return null;
  return { clientId, clientSecret, refreshToken, playlistId, playlistTitle };
}

type Config = NonNullable<ReturnType<typeof youtubeConfig>>;

export async function youtubeAccessToken(cfg: Config): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: cfg.refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!res.ok || !json.access_token) {
    throw new YoutubeError(
      json.error === "invalid_grant"
        ? "Connexion Google expirée ou révoquée : reconnecte le compte YouTube depuis l'admin et mets à jour YOUTUBE_REFRESH_TOKEN."
        : `Connexion Google impossible (${json.error ?? res.status}).`,
      json.error ?? null,
      res.status,
    );
  }
  return json.access_token;
}

async function call<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as T & {
    error?: { message?: string; errors?: { reason?: string }[] };
  };
  if (!res.ok) {
    const reason = json.error?.errors?.[0]?.reason ?? null;
    throw new YoutubeError(json.error?.message ?? `Erreur YouTube ${res.status}`, reason, res.status);
  }
  return json;
}

/** IDs des vidéos déjà présentes dans la playlist (1 unité de quota par page de 50). */
export async function playlistVideoIds(token: string, playlistId: string): Promise<Set<string>> {
  const ids = new Set<string>();
  let pageToken: string | undefined;
  do {
    const q = new URLSearchParams({ part: "contentDetails", playlistId, maxResults: "50" });
    if (pageToken) q.set("pageToken", pageToken);
    const page = await call<{
      items?: { contentDetails?: { videoId?: string } }[];
      nextPageToken?: string;
    }>(token, `/playlistItems?${q}`);
    for (const it of page.items ?? []) if (it.contentDetails?.videoId) ids.add(it.contentDetails.videoId);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return ids;
}

/** Ajoute une vidéo à la fin de la playlist (50 unités de quota). */
export async function addToPlaylist(token: string, playlistId: string, videoId: string): Promise<void> {
  await call(token, "/playlistItems?part=snippet", {
    method: "POST",
    body: JSON.stringify({ snippet: { playlistId, resourceId: { kind: "youtube#video", videoId } } }),
  });
}

/**
 * Playlist du compte connecté portant ce titre (insensible à la casse), créée en non répertoriée
 * si aucune n'existe. Lecture : 1 unité par page de 50 ; création : 50 unités (une seule fois).
 */
export async function findOrCreatePlaylist(token: string, title: string): Promise<string> {
  const wanted = title.toLowerCase();
  let pageToken: string | undefined;
  do {
    const q = new URLSearchParams({ part: "snippet", mine: "true", maxResults: "50" });
    if (pageToken) q.set("pageToken", pageToken);
    const page = await call<{
      items?: { id: string; snippet?: { title?: string } }[];
      nextPageToken?: string;
    }>(token, `/playlists?${q}`);
    const hit = page.items?.find((p) => p.snippet?.title?.trim().toLowerCase() === wanted);
    if (hit) return hit.id;
    pageToken = page.nextPageToken;
  } while (pageToken);

  const created = await call<{ id: string }>(token, "/playlists?part=snippet,status", {
    method: "POST",
    body: JSON.stringify({
      snippet: { title, description: "Les musiques des personnages du Flashback Wiki." },
      status: { privacyStatus: "unlisted" },
    }),
  });
  return created.id;
}
