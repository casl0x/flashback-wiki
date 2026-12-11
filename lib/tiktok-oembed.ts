import { tiktokVideoId } from "@/lib/media-embed";
import { unstable_cache } from "next/cache";

export type TiktokPreview = {
  thumbnailUrl: string;
  /** Vidéo filmée à la verticale (9:16) ; false pour une vidéo paysage. */
  vertical: boolean;
};

/**
 * Miniature et orientation d'une vidéo TikTok, via l'oEmbed public.
 * Les miniatures TikTok expirent au bout de quelques heures : le cache
 * est donc court (1 h) au lieu d'enregistrer l'URL en base.
 */
const fetchTiktokPreview = unstable_cache(
  async (url: string): Promise<TiktokPreview | null> => {
    try {
      const res = await fetch(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`,
        { signal: AbortSignal.timeout(4000) },
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        thumbnail_url?: string;
        thumbnail_width?: number;
        thumbnail_height?: number;
      };
      if (!data.thumbnail_url) return null;
      const w = data.thumbnail_width ?? 0;
      const h = data.thumbnail_height ?? 0;
      return { thumbnailUrl: data.thumbnail_url, vertical: !(w && h) || h >= w };
    } catch {
      return null;
    }
  },
  ["tiktok-oembed"],
  { revalidate: 3600 },
);

export async function getTiktokPreview(
  url: string | null | undefined,
): Promise<TiktokPreview | null> {
  return url && tiktokVideoId(url) ? fetchTiktokPreview(url) : null;
}
