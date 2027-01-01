"use client";

import { Button, Notice } from "@/app/_composents/admin/ui";
import { syncYoutubePlaylistBatch, type YoutubeSyncBatch } from "@/lib/admin/actions/youtube";
import { useState } from "react";

type Sound = YoutubeSyncBatch["notYoutube"][number];

/** Ajoute à la playlist YouTube du wiki les musiques de la base qui n'y sont pas encore. */
export default function YoutubeSyncButton() {
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [notYoutube, setNotYoutube] = useState<Sound[]>([]);
  const [failed, setFailed] = useState<YoutubeSyncBatch["failed"]>([]);
  const [playlistUrl, setPlaylistUrl] = useState<string | null>(null);

  async function run() {
    setRunning(true);
    setMsg(null);
    setNotYoutube([]);
    setFailed([]);
    let added = 0;
    const failedAll: YoutubeSyncBatch["failed"] = [];
    try {
      for (;;) {
        const r = await syncYoutubePlaylistBatch(failedAll.map((f) => f.videoId));
        if (!r.ok) {
          setMsg({ tone: "error", text: `${r.error}${added ? ` (${added} vidéo(s) déjà ajoutée(s))` : ""}` });
          return;
        }
        const d = r.data;
        added += d.added.length;
        failedAll.push(...d.failed);
        setNotYoutube(d.notYoutube);
        setPlaylistUrl(d.playlistUrl);
        setFailed([...failedAll]);
        if (d.quotaExceeded) {
          setMsg({
            tone: "error",
            text:
              `Quota YouTube du jour atteint après ${added} ajout(s). ` +
              `Il reste ${d.remaining} vidéo(s) : relance demain (remise à zéro vers 9 h).`,
          });
          return;
        }
        if (d.done) {
          setMsg({
            tone: "ok",
            text:
              `Terminé : ${added} vidéo(s) ajoutée(s), ${d.alreadyThere} déjà dans la playlist ` +
              `(${d.total} vidéo(s) YouTube en base).`,
          });
          return;
        }
        setMsg({ tone: "ok", text: `${added} vidéo(s) ajoutée(s), encore ${d.remaining}…` });
      }
    } catch (e) {
      setMsg({ tone: "error", text: e instanceof Error ? e.message : "Erreur inconnue" });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={running} onClick={run}>
          {running ? "Synchronisation…" : "Synchroniser la playlist YouTube"}
        </Button>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        {playlistUrl && (
          <a
            href={playlistUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[14px] font-semibold text-lilac hover:text-[#DCCBFF]"
          >
            Ouvrir la playlist
          </a>
        )}
      </div>
      {failed.length > 0 && (
        <SoundList
          title={`${failed.length} vidéo(s) refusée(s) par YouTube (supprimée, privée…)`}
          sounds={failed.map((f) => ({ ...f, titre: `${f.titre}, ${f.reason}` }))}
        />
      )}
      {notYoutube.length > 0 && (
        <SoundList title={`${notYoutube.length} son(s) sans lien vidéo YouTube, non synchronisé(s)`} sounds={notYoutube} />
      )}
    </div>
  );
}

function SoundList({ title, sounds }: { title: string; sounds: Sound[] }) {
  return (
    <details className="rounded-md border border-line bg-panel px-4 py-3 text-[14px]">
      <summary className="cursor-pointer font-semibold text-[#D6CBE6]">{title}</summary>
      <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
        {sounds.map((s) => (
          <li key={s.id} className="text-soft">
            <span className="text-foreground">{s.titre}</span>, {s.perso},{" "}
            <a href={s.url} target="_blank" rel="noreferrer" className="text-lilac underline-offset-4 hover:underline focus-visible:underline hover:text-foreground">
              lien
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
