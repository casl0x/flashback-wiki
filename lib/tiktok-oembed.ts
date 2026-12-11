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
 * Une erreur est levée en cas d'échec pour ne pas mettre en cache un résultat vide.
 */
const fetchTiktokPreview = unstable_cache(
  async (url: string): Promise<TiktokPreview> => {
    const res = await fetch(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`,
      {
        headers: {
          // Sans User-Agent de navigateur, TikTok refuse souvent la requête.
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) throw new Error(`oEmbed TikTok : HTTP ${res.status}`);
    const data = (await res.json()) as {
      thumbnail_url?: string;
      thumbnail_width?: number;
      thumbnail_height?: number;
    };
    if (!data.thumbnail_url)
      throw new Error(
        `oEmbed TikTok : pas de miniature (${JSON.stringify(data).slice(0, 300)})`,
      );
    const w = data.thumbnail_width ?? 0;
    const h = data.thumbnail_height ?? 0;
    return { thumbnailUrl: data.thumbnail_url, vertical: !(w && h) || h >= w };
  },
  ["tiktok-oembed-v2"],
  { revalidate: 3600 },
);

export async function getTiktokPreview(
  url: string | null | undefined,
): Promise<TiktokPreview | null> {
  if (!url || !tiktokVideoId(url)) return null;
  try {
    return await fetchTiktokPreview(url);
  } catch (e) {
    console.warn("[tiktok-oembed]", url, e instanceof Error ? e.message : e);
    return null;
  }
}
