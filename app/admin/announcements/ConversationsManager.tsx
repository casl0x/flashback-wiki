"use client";

import { ChatThread } from "@/app/_composents/chat/ChatThread";
import type { AdminConversation, AdminConversationSummary } from "@/lib/conversations/shared";
import { cn } from "@/lib/utils";
import { MessageCircle, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  closeConversation,
  getConversation,
  listConversations,
  replyToConversation,
} from "./actions";

const POLL_MS = 10_000;

function when(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Onglet Annonces > Conversations : les fils ouverts avec les membres. */
export default function ConversationsManager({ initialId }: { initialId: string | null }) {
  const [list, setList] = useState<AdminConversationSummary[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const [current, setCurrent] = useState<AdminConversation | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const rows = await listConversations();
      setList(rows);
      setError(null);
      if (selectedId) {
        const c = await getConversation(selectedId);
        setCurrent(c);
        if (!c) setSelectedId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chargement impossible.");
      setList((l) => l ?? []);
    }
  }, [selectedId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement asynchrone
    refresh();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  function select(id: string) {
    setConfirmClose(false);
    setCurrent(null);
    setSelectedId(id);
    // Garde la conversation ouverte dans l'URL (retour, rechargement).
    window.history.replaceState(null, "", `/admin/announcements?tab=conversations&c=${id}`);
  }

  async function reply(text: string) {
    if (!current) return;
    await replyToConversation(current.id, text);
    await refresh();
  }

  async function close() {
    if (!current) return;
    setClosing(true);
    try {
      await closeConversation(current.id);
      setSelectedId(null);
      setCurrent(null);
      setConfirmClose(false);
      window.history.replaceState(null, "", "/admin/announcements?tab=conversations");
      await refresh();
    } finally {
      setClosing(false);
    }
  }

  const name = (c: { pseudo: string | null }) => c.pseudo ?? "Membre sans pseudo";

  return (
    <div className="p-6">
      {error && <p className="mb-3 text-[14px] text-red-400">{error}</p>}
      <div className="grid min-h-[480px] grid-cols-1 gap-4 md:grid-cols-[280px_1fr]">
        {/* Liste */}
        <div className="flex flex-col gap-1.5">
          {list === null ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-md border border-border bg-card" />
            ))
          ) : list.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-[15px] text-text-muted">
              Aucune conversation ouverte. Envoie un message privé depuis l&apos;onglet Annonces
              (« Un utilisateur ») : le membre pourra y répondre ici.
            </p>
          ) : (
            list.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => select(c.id)}
                className={cn(
                  "flex flex-col gap-0.5 rounded-md border p-3 text-left transition-colors",
                  c.id === selectedId
                    ? "border-accent/50 bg-accent/10"
                    : "border-border bg-card hover:bg-elevated",
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="truncate text-[14px] font-semibold text-text-primary">{name(c)}</span>
                  {c.unread > 0 && (
                    <span className="rounded-full bg-red-500 px-1.5 text-[14px] font-bold text-white">
                      {c.unread}
                    </span>
                  )}
                  <span className="ml-auto flex-none text-[14px] text-text-muted">{when(c.lastMessageAt)}</span>
                </span>
                <span className="line-clamp-1 text-[14px] text-text-secondary">
                  {c.lastFromAdmin ? "Toi : " : ""}
                  {c.lastText}
                </span>
              </button>
            ))
          )}
        </div>

        {/* Fil */}
        <div className="flex h-[min(70vh,640px)] flex-col overflow-hidden rounded-md border border-border bg-card">
          {!selectedId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-[15px] text-text-muted">
              <MessageCircle className="h-6 w-6" />
              Choisis une conversation.
            </div>
          ) : !current ? (
            <div className="flex-1 animate-pulse" />
          ) : (
            <>
              <div className="flex items-center gap-2 border-b border-border px-3 py-2">
                <span className="text-[14px] font-semibold text-text-primary">{name(current)}</span>
                <div className="ml-auto flex items-center gap-1.5">
                  {confirmClose ? (
                    <>
                      <span className="text-[14px] text-text-secondary">
                        Supprimer la conversation et ses messages ?
                      </span>
                      <button
                        type="button"
                        onClick={close}
                        disabled={closing}
                        className="rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1 text-[14px] font-semibold text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                      >
                        {closing ? "…" : "Fermer et supprimer"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClose(false)}
                        className="rounded-md border border-border px-2 py-1 text-[14px] text-text-muted hover:text-text-primary"
                      >
                        Annuler
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClose(true)}
                      className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[14px] text-text-muted hover:border-red-500/30 hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      Fermer la conversation
                    </button>
                  )}
                </div>
              </div>
              <ChatThread
                className="flex-1"
                messages={current.messages}
                side="admin"
                otherLabel={name(current)}
                onSend={reply}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
