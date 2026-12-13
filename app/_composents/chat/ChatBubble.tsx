"use client";

import type { UserChatThread } from "@/lib/conversations/shared";
import { cn } from "@/lib/utils";
import { ChevronLeft, ExternalLink, MessageCircle, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChatThread } from "./ChatThread";

const POLL_CLOSED_MS = 60_000;
const POLL_OPEN_MS = 8_000;

function readSeen(key: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}

function writeSeen(key: string, seen: Record<string, string>) {
  try {
    localStorage.setItem(key, JSON.stringify(seen));
  } catch {
    // navigation privée : pas grave
  }
}

export type ChatBubbleProps = {
  /** Route GET qui renvoie `{ threads: UserChatThread[] }`. */
  endpoint: string;
  /** De quel côté on écrit. */
  side: "admin" | "user";
  /** Libellé de l'autre côté dans les bulles de message. */
  otherLabel: (t: UserChatThread) => string;
  send: (t: UserChatThread, text: string) => Promise<void>;
  /** Fil avec non-lus côté serveur (kind "admin") : le marquer comme lu. */
  markRead: (t: UserChatThread) => Promise<void>;
  close?: (t: UserChatThread) => Promise<void>;
  /** Petit texte au-dessus du fil (ex. : « s'efface à la validation »). */
  note?: (t: UserChatThread) => string | null;
  /** Événement window qui ouvre la bulle (detail = clé du fil, ou null pour la liste). */
  openEvent?: string;
};

/**
 * Bulle de chat en bas à droite, avec la liste des fils ouverts et le fil choisi.
 * N'apparaît que s'il y a au moins un fil. Les fils de proposition n'ont pas de
 * « lu » en base : le dernier message vu est gardé dans le navigateur.
 */
export function ChatBubble({ endpoint, side, otherLabel, send, markRead, close, note, openEvent }: ChatBubbleProps) {
  const seenKey = `flashback-chat-seen-${side}`;
  const [threads, setThreads] = useState<UserChatThread[] | null>(null);
  const [open, setOpen] = useState(false);
  // Fil affiché (null = liste, ou le seul fil s'il n'y en a qu'un).
  const [selected, setSelected] = useState<string | null>(null);
  const [closedNotice, setClosedNotice] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const stateRef = useRef({ open, selected, threads });
  useEffect(() => {
    stateRef.current = { open, selected, threads };
  }, [open, selected, threads]);

  const fromOther = useCallback(
    (m: { fromAdmin: boolean }) => (side === "user" ? m.fromAdmin : !m.fromAdmin),
    [side],
  );

  const markSeen = useCallback(
    (t: UserChatThread) => {
      if (t.unread === 0) return;
      if (t.kind === "admin") markRead(t).catch(() => {});
      else {
        const last = t.messages.filter(fromOther).at(-1);
        if (last) writeSeen(seenKey, { ...readSeen(seenKey), [t.key]: last.createdAt });
      }
      setThreads((list) => list?.map((x) => (x.key === t.key ? { ...x, unread: 0 } : x)) ?? list);
    },
    [markRead, fromOther, seenKey],
  );

  const load = useCallback(async () => {
    try {
      const r = await fetch(endpoint, { cache: "no-store" });
      const d: { threads?: UserChatThread[] } = r.ok ? await r.json() : {};
      const seen = readSeen(seenKey);
      const next = (d.threads ?? []).map((t) =>
        t.kind === "suggestion"
          ? { ...t, unread: t.messages.filter((m) => fromOther(m) && m.createdAt > (seen[t.key] ?? "")).length }
          : t,
      );
      const { open: isOpen, selected: sel, threads: prev } = stateRef.current;
      // Le fil ouvert vient de disparaître : conversation fermée ou proposition traitée.
      const shownKey = sel ?? (prev?.length === 1 ? prev[0].key : null);
      if (isOpen && shownKey && prev?.some((t) => t.key === shownKey) && !next.some((t) => t.key === shownKey)) {
        setClosedNotice(true);
        setSelected(null);
      }
      setThreads(next);
      // Fil affiché : ce qui arrive est lu.
      if (isOpen) {
        const shown = sel ? next.find((t) => t.key === sel) : next.length === 1 ? next[0] : undefined;
        if (shown) markSeen(shown);
      }
    } catch {
      // réseau : on réessaiera au prochain tour
    }
  }, [endpoint, seenKey, fromOther, markSeen]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement asynchrone
    load();
    const t = setInterval(
      () => document.visibilityState === "visible" && load(),
      open ? POLL_OPEN_MS : POLL_CLOSED_MS,
    );
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open, load]);

  useEffect(() => {
    if (!openEvent) return;
    const onOpen = (e: Event) => {
      setClosedNotice(false);
      setSelected((e as CustomEvent<string | null>).detail ?? null);
      setOpen(true);
      load();
    };
    window.addEventListener(openEvent, onOpen);
    return () => window.removeEventListener(openEvent, onOpen);
  }, [openEvent, load]);

  // Échap ferme le panneau.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const list = threads ?? [];
  const current =
    (selected ? list.find((t) => t.key === selected) : undefined) ??
    (list.length === 1 && !closedNotice ? list[0] : undefined);
  const totalUnread = list.reduce((n, t) => n + t.unread, 0);

  if (list.length === 0 && !(open && closedNotice)) return null;

  function select(key: string | null) {
    setConfirmClose(false);
    setClosedNotice(false);
    setSelected(key);
    const t = key && list.find((x) => x.key === key);
    if (t) markSeen(t);
  }

  async function doClose(t: UserChatThread) {
    if (!close) return;
    await close(t);
    setConfirmClose(false);
    setSelected(null);
    await load();
  }

  const noteText = current && note ? note(current) : null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Messages"
          className="flex h-[min(480px,calc(100dvh-110px))] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-border px-3 py-3">
            {current && list.length > 1 ? (
              <button
                type="button"
                onClick={() => select(null)}
                aria-label="Toutes les conversations"
                className="flex h-7 w-7 flex-none items-center justify-center rounded-md text-text-muted hover:bg-elevated hover:text-text-primary"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : (
              <MessageCircle className="ml-1 h-4 w-4 flex-none text-accent-light" aria-hidden />
            )}
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold text-text-primary">
                {current ? current.title : "Messages"}
              </span>
              {current?.subtitle && (
                <span className="truncate text-[11px] text-text-muted">{current.subtitle}</span>
              )}
            </span>
            <div className="ml-auto flex flex-none items-center gap-0.5">
              {current?.href && (
                <Link
                  href={current.href}
                  aria-label="Ouvrir la page"
                  title="Ouvrir la page"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-elevated hover:text-text-primary"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
              {current?.canClose && close && (
                <button
                  type="button"
                  onClick={() => setConfirmClose((c) => !c)}
                  aria-label="Fermer la conversation"
                  title="Fermer la conversation"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-elevated hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Réduire le chat"
                className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-elevated hover:text-text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {current ? (
            <>
              {confirmClose && (
                <div className="flex flex-wrap items-center gap-2 border-b border-border bg-red-500/5 px-3 py-2 text-[12px] text-text-secondary">
                  Supprimer la conversation et ses messages ?
                  <button
                    type="button"
                    onClick={() => doClose(current)}
                    className="rounded-md border border-red-500/40 bg-red-500/10 px-2 py-0.5 font-semibold text-red-400 hover:bg-red-500/20"
                  >
                    Fermer et supprimer
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClose(false)}
                    className="text-text-muted hover:text-text-primary"
                  >
                    Annuler
                  </button>
                </div>
              )}
              {noteText && (
                <p className="border-b border-border px-4 py-2 text-[11px] text-text-muted">{noteText}</p>
              )}
              <ChatThread
                key={current.key}
                className="flex-1"
                messages={current.messages}
                side={side}
                otherLabel={otherLabel(current)}
                onSend={async (text) => {
                  await send(current, text);
                  await load();
                }}
              />
            </>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              {closedNotice && (
                <p className="border-b border-border px-4 py-3 text-[12px] text-text-muted">
                  Cette conversation a été fermée.
                </p>
              )}
              {list.map((t) => {
                const last = t.messages.at(-1);
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => select(t.key)}
                    className="flex flex-col gap-0.5 border-b border-border px-4 py-3 text-left transition-colors hover:bg-elevated"
                  >
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-text-primary">{t.title}</span>
                      {t.subtitle && (
                        <span className="truncate text-[11px] text-text-muted">{t.subtitle}</span>
                      )}
                      {t.unread > 0 && (
                        <span className="ml-auto flex-none rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                          {t.unread}
                        </span>
                      )}
                    </span>
                    {last && (
                      <span
                        className={cn(
                          "line-clamp-1 text-[12px]",
                          t.unread ? "text-text-primary" : "text-text-secondary",
                        )}
                      >
                        {fromOther(last) ? "" : "Toi : "}
                        {last.text}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
      {list.length > 0 && (
        <button
          type="button"
          onClick={() => {
            if (!open && current) markSeen(current);
            setOpen(!open);
          }}
          aria-label={
            totalUnread > 0 ? `Messages, ${totalUnread} non lu${totalUnread > 1 ? "s" : ""}` : "Messages"
          }
          aria-expanded={open}
          className="relative flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white shadow-lg transition-transform hover:scale-105"
        >
          <MessageCircle className="h-5 w-5" />
          {totalUnread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
              {totalUnread > 9 ? "9+" : totalUnread}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
