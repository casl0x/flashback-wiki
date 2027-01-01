"use client";

import type { MusicItem } from "@/lib/music";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { canPlay, startEngine, type Engine } from "./engine";

/** File de lecture de la page Musiques : un son à la fois, suivant, précédent, aléatoire, répétition. */
export function useMusicPlayer(tracks: MusicItem[], hostRef: RefObject<HTMLDivElement | null>) {
  const [key, setKey] = useState(tracks[0]?.key ?? "");
  const [playing, setPlaying] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [time, setTime] = useState({ position: 0, duration: 0 });
  const [volume, setVol] = useState(70);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [error, setError] = useState(false);
  // Tirage de la lecture aléatoire : fixé à l'avance, pour que « À suivre » dise vrai.
  const [drawn, setDrawn] = useState<string | null>(null);

  const engine = useRef<Engine | null>(null);
  const run = useRef(0);
  const past = useRef<string[]>([]);
  const endRef = useRef<() => void>(() => {});

  const current = tracks.find((t) => t.key === key) ?? tracks[0];
  const index = tracks.indexOf(current);
  const draw = useCallback(
    (avoid: string) => {
      const pool = tracks.filter((t) => t.key !== avoid);
      return pool[Math.floor(Math.random() * pool.length)]?.key ?? null;
    },
    [tracks],
  );
  const upNext =
    tracks.length < 2
      ? null
      : ((shuffle && tracks.find((t) => t.key === drawn)) || tracks[(index + 1) % tracks.length]);

  const stop = useCallback(() => {
    run.current += 1;
    try {
      engine.current?.destroy();
    } catch {
      /* le lecteur de la plateforme a déjà disparu */
    }
    engine.current = null;
    hostRef.current?.replaceChildren();
  }, [hostRef]);
  useEffect(() => stop, [stop]);

  async function start(track: MusicItem) {
    stop();
    const id = run.current;
    const live = () => id === run.current;
    setKey(track.key);
    setTime({ position: 0, duration: 0 });
    setError(false);
    setPlaying(false);
    setMounted(false);
    if (shuffle) setDrawn(draw(track.key));
    const fail = () => {
      if (!live()) return;
      stop();
      setMounted(false);
      setPlaying(false);
      setError(true);
    };
    if (!hostRef.current || !canPlay(track.url, track.platform)) return fail();
    setMounted(true);
    try {
      const e = await startEngine(
        hostRef.current,
        track,
        muted ? 0 : volume,
        {
          onPlaying: (v) => live() && setPlaying(v),
          onTime: (position, duration) => live() && setTime({ position, duration: duration || 0 }),
          onEnd: () => live() && endRef.current(),
          onError: fail,
        },
        () => !live(),
      );
      if (live()) engine.current = e;
      else e?.destroy();
    } catch {
      fail();
    }
  }

  /** Choix dans la liste : le même son bascule entre lecture et pause. */
  function select(track: MusicItem) {
    if (track.key === current?.key && engine.current) return toggle();
    if (track.key !== current?.key) past.current.push(current.key);
    void start(track);
  }
  function toggle() {
    if (!engine.current) return void (current && start(current));
    if (playing) engine.current.pause();
    else engine.current.play();
  }
  function next() {
    if (upNext) {
      past.current.push(current.key);
      void start(upNext);
    }
  }
  function previous() {
    // Comme dans les applis de musique : après quelques secondes, on revient d'abord au début.
    if (time.position > 4 && engine.current) return seek(0);
    const back = tracks.find((t) => t.key === past.current.pop()) ?? tracks[(index - 1 + tracks.length) % tracks.length];
    if (back) void start(back);
  }
  function seek(position: number) {
    setTime((t) => ({ ...t, position }));
    engine.current?.seek(position);
  }
  function setVolume(v: number) {
    setVol(v);
    setMuted(v === 0);
    engine.current?.volume?.(v);
  }
  function toggleMute() {
    engine.current?.volume?.(muted ? volume || 70 : 0);
    if (muted && !volume) setVol(70);
    setMuted(!muted);
  }
  function toggleShuffle() {
    setDrawn(shuffle ? null : draw(current.key));
    setShuffle(!shuffle);
  }

  useEffect(() => {
    endRef.current = () => {
      if (repeat) {
        seek(0);
        engine.current?.play();
      } else if (upNext) next();
      else setPlaying(false);
    };
  });

  return {
    current,
    upNext,
    playing,
    mounted,
    ...time,
    volume,
    muted,
    shuffle,
    repeat,
    error,
    select,
    toggle,
    next,
    previous,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat: () => setRepeat((r) => !r),
  };
}

export type MusicPlayerState = ReturnType<typeof useMusicPlayer>;
