"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import { visibleCharacter } from "@/lib/hidden-characters";
import { youtubeVideoId } from "@/lib/media-embed";
import {
  YoutubeError,
  addToPlaylist,
  playlistVideoIds,
  youtubeAccessToken,
  youtubeConfig,
} from "@/lib/youtube-playlist";
import { failure, type ActionResult } from "./shared";

/** Ajouts par appel : garde chaque appel court (le bouton enchaîne les lots). */
const BATCH_SIZE = 15;

export type YoutubeSyncSound = { id: string; titre: string; perso: string; url: string };

export type YoutubeSyncBatch = {
  /** Sons ajoutés à la playlist pendant ce lot. */
  added: YoutubeSyncSound[];
  /** Sons refusés par YouTube (vidéo supprimée, privée…), avec la raison. */
  failed: (YoutubeSyncSound & { videoId: string; reason: string })[];
  /** Sons sans lien vidéo YouTube (Spotify, SoundCloud, lien de playlist…). */
  notYoutube: YoutubeSyncSound[];
  /** Vidéos uniques à synchroniser / déjà présentes avant ce lot. */
  total: number;
  alreadyThere: number;
  /** Il reste des vidéos à ajouter (à traiter au lot suivant). */
  remaining: number;
  /** Quota YouTube du jour épuisé : relancer demain. */
  quotaExceeded: boolean;
  done: boolean;
};

/**
 * Ajoute à la playlist YouTube les musiques de la base qui n'y sont pas encore.
 * Sens unique (base → YouTube) : rien n'est retiré de la playlist. Les persos masqués
 * sont ignorés, comme sur le site. Relançable sans danger.
 *
 * `skipVideoIds` : vidéos déjà refusées lors des lots précédents, à ne pas retenter.
 */
export async function syncYoutubePlaylistBatch(
  skipVideoIds: string[] = [],
): Promise<ActionResult<YoutubeSyncBatch>> {
  try {
    await requireAdmin("users");
    const cfg = youtubeConfig();
    if (!cfg) {
      return {
        ok: false,
        error:
          "YouTube n'est pas configuré : il manque YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, " +
          "YOUTUBE_REFRESH_TOKEN ou YOUTUBE_PLAYLIST_ID dans les variables Vercel.",
      };
    }

    const sounds = await prisma.sound.findMany({
      where: { character: visibleCharacter },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, titre: true, url: true, character: { select: { nom: true } } },
    });

    // Une entrée par vidéo (le même son peut être lié à plusieurs persos).
    const byVideo = new Map<string, YoutubeSyncSound>();
    const notYoutube: YoutubeSyncSound[] = [];
    for (const s of sounds) {
      const item = { id: s.id, titre: s.titre, perso: s.character.nom, url: s.url };
      const videoId = youtubeVideoId(s.url);
      if (!videoId) notYoutube.push(item);
      else if (!byVideo.has(videoId)) byVideo.set(videoId, item);
    }

    const token = await youtubeAccessToken(cfg);
    const present = await playlistVideoIds(token, cfg.playlistId);
    const skip = new Set(skipVideoIds);
    const missing = [...byVideo.entries()].filter(([id]) => !present.has(id) && !skip.has(id));

    const added: YoutubeSyncSound[] = [];
    const failed: YoutubeSyncBatch["failed"] = [];
    let quotaExceeded = false;
    let processed = 0;
    for (const [videoId, sound] of missing.slice(0, BATCH_SIZE)) {
      try {
        await addToPlaylist(token, cfg.playlistId, videoId);
        added.push(sound);
      } catch (e) {
        if (!(e instanceof YoutubeError)) throw e;
        if (e.quotaExceeded) {
          quotaExceeded = true;
          break;
        }
        // Erreur liée à la playlist elle-même : inutile de continuer.
        if (e.reason === "playlistNotFound" || e.status === 401) throw e;
        failed.push({ ...sound, videoId, reason: e.reason ?? e.message });
      }
      processed++;
    }

    const remaining = missing.length - processed;
    return {
      ok: true,
      data: {
        added,
        failed,
        notYoutube,
        total: byVideo.size,
        alreadyThere: [...byVideo.keys()].filter((id) => present.has(id)).length,
        remaining,
        quotaExceeded,
        done: quotaExceeded || remaining <= 0,
      },
    };
  } catch (err) {
    if (err instanceof YoutubeError) return { ok: false, error: err.message };
    return failure(err);
  }
}
