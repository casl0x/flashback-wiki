// Lecteurs des plateformes (YouTube, Spotify, SoundCloud) derrière les mêmes commandes.
import { youtubeVideoId, type SoundPlatform } from "@/lib/media-embed";

export type Events = {
  onPlaying: (playing: boolean) => void;
  /** Position et durée, en secondes. */
  onTime: (position: number, duration: number) => void;
  onEnd: () => void;
  onError: () => void;
};

export type Engine = {
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  /** De 0 à 100 ; absent quand la plateforme ne laisse pas régler le volume. */
  volume?: (v: number) => void;
  destroy: () => void;
};

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allow: boolean): void;
  setVolume(v: number): void;
  unMute(): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
};
type SpotifyController = {
  play(): void;
  pause(): void;
  resume(): void;
  seek(s: number): void;
  destroy(): void;
  addListener(name: string, cb: (e: { data: { position: number; duration: number; isPaused: boolean } }) => void): void;
};
type SpotifyApi = {
  createController(el: HTMLElement, opts: object, cb: (c: SpotifyController) => void): void;
};
type SCWidget = {
  play(): void;
  pause(): void;
  seekTo(ms: number): void;
  setVolume(v: number): void;
  getDuration(cb: (ms: number) => void): void;
  bind(name: string, cb: (e: { currentPosition: number }) => void): void;
};
type W = Window & {
  YT?: { Player: new (el: HTMLElement, opts: object) => YTPlayer };
  onYouTubeIframeAPIReady?: () => void;
  onSpotifyIframeApiReady?: (api: SpotifyApi) => void;
  SC?: { Widget: (el: HTMLIFrameElement) => SCWidget };
};

const pending = new Map<string, Promise<unknown>>();

/** Charge un script une seule fois ; un échec n'est pas retenu, pour pouvoir réessayer. */
function load<T>(src: string, ready: (resolve: (v: T) => void, script: HTMLScriptElement) => void): Promise<T> {
  const known = pending.get(src);
  if (known) return known as Promise<T>;
  const p = new Promise<T>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onerror = () => {
      pending.delete(src);
      script.remove();
      reject(new Error(src));
    };
    ready(resolve, script);
    document.head.append(script);
  });
  pending.set(src, p);
  return p;
}

const win = () => window as W;

const loadYoutube = () =>
  load<NonNullable<W["YT"]>>("https://www.youtube.com/iframe_api", (resolve) => {
    win().onYouTubeIframeAPIReady = () => resolve(win().YT!);
  });
const loadSpotify = () =>
  load<SpotifyApi>("https://open.spotify.com/embed/iframe-api/v1", (resolve) => {
    win().onSpotifyIframeApiReady = resolve;
  });
const loadSoundcloud = () =>
  load<NonNullable<W["SC"]>>("https://w.soundcloud.com/player/api.js", (resolve, script) => {
    script.onload = () => resolve(win().SC!);
  });

const spotifyUri = (url: string) => {
  const m = url.match(/\/(track|album|playlist|episode|artist)\/([A-Za-z0-9]+)/);
  return m ? `spotify:${m[1]}:${m[2]}` : null;
};

/** Le son peut être commandé depuis la platine ; sinon on ouvre le lien. */
export function canPlay(url: string, platform: SoundPlatform): boolean {
  if (platform === "youtube") return !!youtubeVideoId(url);
  if (platform === "spotify") return !!spotifyUri(url);
  return platform === "soundcloud";
}

/** Monte le lecteur de la plateforme dans `host` et lance le son. */
export async function startEngine(
  host: HTMLElement,
  track: { url: string; platform: SoundPlatform; titre: string },
  volume: number,
  on: Events,
  cancelled: () => boolean,
): Promise<Engine | null> {
  const slot = document.createElement("div");

  if (track.platform === "youtube") {
    const YT = await loadYoutube();
    if (cancelled()) return null;
    host.replaceChildren(slot);
    return new Promise((resolve) => {
      let timer = 0;
      const player: YTPlayer = new YT.Player(slot, {
        width: "100%",
        height: "100%",
        host: "https://www.youtube-nocookie.com",
        videoId: youtubeVideoId(track.url),
        playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, origin: window.location.origin },
        events: {
          onReady: () => {
            player.setVolume(volume);
            player.playVideo();
          },
          onStateChange: (e: { data: number }) => {
            window.clearInterval(timer);
            if (e.data === 1) {
              const tick = () => on.onTime(player.getCurrentTime(), player.getDuration());
              tick();
              timer = window.setInterval(tick, 500);
              on.onPlaying(true);
            } else if (e.data === 2) on.onPlaying(false);
            else if (e.data === 0) on.onEnd();
          },
          onError: () => on.onError(),
        },
      });
      resolve({
        play: () => player.playVideo?.(),
        pause: () => player.pauseVideo?.(),
        seek: (s) => player.seekTo?.(s, true),
        volume: (v) => {
          if (v > 0) player.unMute?.();
          player.setVolume?.(v);
        },
        destroy: () => {
          window.clearInterval(timer);
          player.destroy?.();
        },
      });
    });
  }

  if (track.platform === "spotify") {
    const api = await loadSpotify();
    if (cancelled()) return null;
    host.replaceChildren(slot);
    return new Promise((resolve) => {
      api.createController(slot, { uri: spotifyUri(track.url), width: "100%", height: "100%", theme: "dark" }, (c) => {
        let started = false;
        let ended = false;
        c.addListener("ready", () => c.play());
        c.addListener("playback_update", ({ data }) => {
          const pos = data.position / 1000;
          const dur = data.duration / 1000;
          on.onTime(pos, dur);
          if (!data.isPaused) {
            started = true;
            ended = false;
            on.onPlaying(true);
          } else if (started && !ended) {
            // Spotify n'annonce pas la fin : il repasse en pause au bout (ou au tout début) du son.
            ended = dur > 0 && (pos >= dur - 1 || pos === 0);
            if (ended) on.onEnd();
            else on.onPlaying(false);
          }
        });
        resolve({
          play: () => c.resume(),
          pause: () => c.pause(),
          seek: (s) => c.seek(s),
          destroy: () => c.destroy(),
        });
      });
    });
  }

  const SC = await loadSoundcloud();
  if (cancelled()) return null;
  const frame = document.createElement("iframe");
  frame.title = track.titre;
  frame.allow = "autoplay";
  frame.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(track.url)}&auto_play=true&visual=true&color=%237c3aed`;
  host.replaceChildren(frame);
  const w = SC.Widget(frame);
  let duration = 0;
  w.bind("ready", () => {
    w.setVolume(volume);
    w.getDuration((ms) => (duration = ms / 1000));
    w.play();
  });
  w.bind("play", () => on.onPlaying(true));
  w.bind("pause", () => on.onPlaying(false));
  w.bind("playProgress", (e) => on.onTime(e.currentPosition / 1000, duration));
  w.bind("finish", () => on.onEnd());
  w.bind("error", () => on.onError());
  return {
    play: () => w.play(),
    pause: () => w.pause(),
    seek: (s) => w.seekTo(s * 1000),
    volume: (v) => w.setVolume(v),
    destroy: () => frame.remove(),
  };
}
