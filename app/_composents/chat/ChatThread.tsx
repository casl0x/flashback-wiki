"use client";

import { MentionText } from "@/app/_composents/MentionText";
import { CONVERSATION_TEXT_MAX, type ChatMessage } from "@/lib/conversations/shared";
import { cn } from "@/lib/utils";
import { SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function time(iso: string) {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return d.toLocaleString("fr-FR", today
    ? { hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/**
 * Fil de messages + zone de saisie, partagé par le chat du membre et l'admin.
 * `side` : de quel côté on écrit (ses messages à droite).
 */
export function ChatThread({
  messages,
  side,
  otherLabel,
  onSend,
  placeholder = "Écris ta réponse…",
  className,
}: {
  messages: ChatMessage[];
  side: "admin" | "user";
  otherLabel: string;
  onSend: (text: string) => Promise<void>;
  placeholder?: string;
  className?: string;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Toujours afficher le dernier message.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  async function send() {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setError(null);
    try {
      await onSend(t);
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
        {messages.map((m) => {
          const mine = (side === "admin") === m.fromAdmin;
          return (
            <div key={m.id} className={cn("flex max-w-[85%] flex-col", mine ? "self-end items-end" : "self-start items-start")}>
              <div
                className={cn(
                  "whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[13px] leading-snug",
                  mine
                    ? "rounded-br-sm bg-accent text-white"
                    : "rounded-bl-sm border border-border bg-elevated text-text-primary",
                )}
              >
                <MentionText text={m.text} links />
              </div>
              <span className="mt-0.5 px-1 text-[10px] text-text-muted">
                {mine ? "Toi" : otherLabel} · {time(m.createdAt)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="border-t border-border p-2">
        {error && <p className="mb-1 px-1 text-[11px] text-red-400">{error}</p>}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={CONVERSATION_TEXT_MAX}
            placeholder={placeholder}
            aria-label="Message"
            className="max-h-32 min-h-9 flex-1 resize-none rounded-lg border border-border bg-input px-3 py-2 text-[13px] text-text-primary outline-none focus:border-accent field-sizing-content"
          />
          <button
            type="button"
            onClick={send}
            disabled={sending || !text.trim()}
            aria-label="Envoyer"
            className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-accent text-white transition-colors hover:bg-accent/90 disabled:opacity-50"
          >
            <SendHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
