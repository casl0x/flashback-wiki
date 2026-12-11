"use client";

import { markConversationRead, replyToTeam } from "@/app/_composents/user/chat-actions";
import type { UserConversation } from "@/lib/conversations/shared";
import { useUser } from "@clerk/nextjs";
import { MessageCircle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChatThread } from "./ChatThread";
import { OPEN_CHAT_EVENT } from "./open-chat";

const POLL_CLOSED_MS = 60_000;
const POLL_OPEN_MS = 8_000;

/**
 * Petit chat en bas à droite pour répondre aux messages privés de l'équipe.
 * N'apparaît que si le membre a une conversation ouverte ; quand l'équipe la ferme,
 * elle est supprimée et le chat disparaît.
 */
export function ChatWidget() {
  const { isLoaded, isSignedIn } = useUser();
  const [conv, setConv] = useState<UserConversation | null>(null);
  const [open, setOpen] = useState(false);
  const [closedByTeam, setClosedByTeam] = useState(false);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/messages", { cache: "no-store" });
      const d: { conversation: UserConversation | null } = r.ok ? await r.json() : { conversation: null };
      setConv((prev) => {
        if (prev && !d.conversation && openRef.current) setClosedByTeam(true);
        return d.conversation;
      });
      if (d.conversation && d.conversation.unread > 0 && openRef.current) {
        await markConversationRead();
        setConv((c) => (c ? { ...c, unread: 0 } : c));
      }
    } catch {
      // réseau : on réessaiera au prochain tour
    }
  }, []);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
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
    const onOpen = () => {
      setClosedByTeam(false);
      setOpen(true);
    };
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);

  // Échap ferme le panneau.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!isSignedIn) return null;
  if (!conv && !(open && closedByTeam)) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Messages de l'équipe"
          className="flex h-[min(480px,calc(100dvh-110px))] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <MessageCircle className="h-4 w-4 text-accent-light" aria-hidden />
            <span className="text-sm font-semibold text-text-primary">Équipe Flashback</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Réduire le chat"
              className="ml-auto flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-elevated hover:text-text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {conv ? (
            <ChatThread
              className="flex-1"
              messages={conv.messages}
              side="user"
              otherLabel="Équipe"
              onSend={async (text) => {
                await replyToTeam(text);
                await load();
              }}
            />
          ) : (
            <p className="m-auto px-6 text-center text-sm text-text-muted">
              L&apos;équipe a fermé cette conversation.
            </p>
          )}
        </div>
      )}
      {conv && (
        <button
          type="button"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next && conv.unread > 0) {
              setConv({ ...conv, unread: 0 });
              markConversationRead().catch(() => {});
            }
          }}
          aria-label={
            conv.unread > 0
              ? `Messages de l'équipe, ${conv.unread} non lu${conv.unread > 1 ? "s" : ""}`
              : "Messages de l'équipe"
          }
          aria-expanded={open}
          className="relative flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white shadow-lg transition-transform hover:scale-105"
        >
          <MessageCircle className="h-5 w-5" />
          {conv.unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
              {conv.unread > 9 ? "9+" : conv.unread}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
