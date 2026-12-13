"use client";

import {
  markConversationRead,
  replyToSuggestionChat,
  replyToTeam,
} from "@/app/_composents/user/chat-actions";
import type { UserChatThread } from "@/lib/conversations/shared";
import { cn } from "@/lib/utils";
import { useUser } from "@clerk/nextjs";
import { ChevronLeft, MessageCircle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChatThread } from "./ChatThread";
import { OPEN_CHAT_EVENT } from "./open-chat";

const POLL_CLOSED_MS = 60_000;
const POLL_OPEN_MS = 8_000;

// Fils de proposition : dernier message de la modération déjà vu, par fil (pas de colonne en base).
const SEEN_KEY = "flashback-chat-seen";

function readSeen(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function writeSeen(seen: Record<string, string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    // navigation privée : pas grave
  }
}

/** Non-lus d'un fil de proposition : messages de la modération après le dernier vu. */
function withLocalUnread(t: UserChatThread, seen: Record<string, string>): UserChatThread {
  if (t.kind !== "suggestion") return t;
  const since = seen[t.key] ?? "";
  return { ...t, unread: t.messages.filter((m) => m.fromAdmin && m.createdAt > since).length };
}

/**
 * Petit chat en bas à droite : messages privés de l'admin et questions de la
 * modération sur les propositions en attente. N'apparaît que s'il y a au moins un fil ;
 * un fil disparaît quand l'admin ferme la conversation ou que la proposition est traitée.
 */
export function ChatWidget() {
  const { isLoaded, isSignedIn } = useUser();
  const [threads, setThreads] = useState<UserChatThread[] | null>(null);
  const [open, setOpen] = useState(false);
  // Fil affiché (null = liste, ou le seul fil s'il n'y en a qu'un).
  const [selected, setSelected] = useState<string | null>(null);
  const [closedNotice, setClosedNotice] = useState(false);
  const stateRef = useRef({ open, selected, threads });
  useEffect(() => {
    stateRef.current = { open, selected, threads };
  }, [open, selected, threads]);

  const markSeen = useCallback((t: UserChatThread) => {
    if (t.unread === 0) return;
    if (t.kind === "admin") markConversationRead().catch(() => {});
    else {
      const last = t.messages.filter((m) => m.fromAdmin).at(-1);
      if (last) writeSeen({ ...readSeen(), [t.key]: last.createdAt });
    }
    setThreads((list) => list?.map((x) => (x.key === t.key ? { ...x, unread: 0 } : x)) ?? list);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/messages", { cache: "no-store" });
      const d: { threads?: UserChatThread[] } = r.ok ? await r.json() : {};
      const seen = readSeen();
      const next = (d.threads ?? []).map((t) => withLocalUnread(t, seen));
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
  }, [markSeen]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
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
  }, [isLoaded, isSignedIn, open, load]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const key = (e as CustomEvent<string | null>).detail ?? null;
      setClosedNotice(false);
      setSelected(key);
      setOpen(true);
      load();
    };
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, [load]);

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

  if (!isSignedIn) return null;
  if (list.length === 0 && !(open && closedNotice)) return null;

  async function send(t: UserChatThread, text: string) {
    if (t.kind === "admin") await replyToTeam(text);
    else await replyToSuggestionChat(t.key.slice(2), text);
    await load();
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Messages"
          className="flex h-[min(480px,calc(100dvh-110px))] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-border px-3 py-3">
            {current && list.length > 1 ? (
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tous les messages"
                className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-elevated hover:text-text-primary"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : (
              <MessageCircle className="ml-1 h-4 w-4 text-accent-light" aria-hidden />
            )}
            <span className="min-w-0 truncate text-sm font-semibold text-text-primary">
              {current ? current.title : "Messages"}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Réduire le chat"
              className="ml-auto flex h-7 w-7 flex-none items-center justify-center rounded-md text-text-muted hover:bg-elevated hover:text-text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {current ? (
            <>
              {current.kind === "suggestion" && (
                <p className="border-b border-border px-4 py-2 text-[11px] text-text-muted">
                  Question de la modération sur ta proposition. Ce fil s&apos;efface dès qu&apos;elle est
                  validée ou refusée.
                </p>
              )}
              <ChatThread
                key={current.key}
                className="flex-1"
                messages={current.messages}
                side="user"
                otherLabel={current.kind === "admin" ? "Admin" : "Modération"}
                onSend={(text) => send(current, text)}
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
                    onClick={() => {
                      setClosedNotice(false);
                      setSelected(t.key);
                      markSeen(t);
                    }}
                    className="flex flex-col gap-0.5 border-b border-border px-4 py-3 text-left transition-colors hover:bg-elevated"
                  >
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-text-primary">{t.title}</span>
                      {t.unread > 0 && (
                        <span className="ml-auto flex-none rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                          {t.unread}
                        </span>
                      )}
                    </span>
                    {last && (
                      <span className={cn("line-clamp-1 text-[12px]", t.unread ? "text-text-primary" : "text-text-secondary")}>
                        {last.fromAdmin ? "" : "Toi : "}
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
            totalUnread > 0
              ? `Messages, ${totalUnread} non lu${totalUnread > 1 ? "s" : ""}`
              : "Messages"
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
