import MusicExplorer from "@/app/_composents/music/MusicExplorer";
import { getMusicItems } from "@/lib/music";
import type { Metadata } from "next";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Musiques – Flashback Wiki",
};

const PLATFORMS = {
  youtube: { label: "YouTube", bg: "#FF0033", fg: "#FFFFFF" },
  spotify: { label: "Spotify", bg: "#1DB954", fg: "#130D1A" },
} as const;

export default async function MusiquesPage() {
  const tracks = await getMusicItems();
  return (
    <main className="wrap-v3 flex flex-col gap-10 pb-16 pt-10">
      <header className="flex flex-col gap-3">
        <h1 className="display m-0 text-[clamp(52px,8vw,112px)]">Musiques</h1>
        <p className="m-0 text-[17px] text-soft">
          Les sons des joueurs, reliés à leurs personnages. Il y a aussi{" "}
          <a href="#playlists" className="text-lilac underline underline-offset-4">
            les playlists complètes du serveur
          </a>
          .
        </p>
      </header>

      <MusicExplorer tracks={tracks} />

      <section id="playlists" aria-labelledby="playlists-h" className="flex flex-col gap-4 scroll-mt-20">
        <h2 id="playlists-h" className="h2-v3 m-0">Les playlists du serveur</h2>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <PlaylistCard
            platform="youtube"
            title="Musiques des personnages du serveur"
            openHref="https://www.youtube.com/playlist?list=PLDqUbGZOxflY"
          >
            <p className="m-0 text-[14px] text-soft">
              Régulièrement synchronisée avec les musiques présentes sur le wiki.
            </p>
            <div
              className="relative w-full overflow-hidden rounded-md"
              style={{ paddingTop: "56.25%" }}
            >
              <iframe
                className="absolute inset-0 h-full w-full"
                src="https://www.youtube.com/embed/videoseries?list=PLDqUbGZOxflY"
                title="Playlist YouTube Flashback WL"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </PlaylistCard>

          <PlaylistCard
            platform="spotify"
            title="Musiques des personnages du serveur"
            openHref="https://open.spotify.com/playlist/4DAL8IjF0txGmEKKeCsUN3"
          >
            <iframe
              className="w-full rounded-md border-0"
              src="https://open.spotify.com/embed/playlist/4DAL8IjF0txGmEKKeCsUN3?utm_source=generator&theme=0"
              height={352}
              loading="lazy"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              title="Playlist Spotify Flashback WL"
            />
          </PlaylistCard>
        </div>
      </section>
    </main>
  );
}

function PlaylistCard({
platform,
title,
openHref,
children,
}: {
platform: keyof typeof PLATFORMS;
title: string;
openHref: string;
children: React.ReactNode;
}) {
const style = PLATFORMS[platform];
return (
  <div className="flex flex-col gap-3 rounded-md bg-panel p-4 sm:p-5">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <span
          className="rounded px-2 py-0.5 text-[14px] font-extrabold"
          style={{ background: style.bg, color: style.fg }}
        >
          {style.label}
        </span>
        <span className="text-[14px] font-semibold text-foreground">
          {title}
        </span>
      </div>
      <a
        href={openHref}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-11 flex-none items-center text-[14px] font-semibold text-lilac hover:underline"
      >
        Ouvrir
      </a>
    </div>
    {children}
  </div>
);
}
