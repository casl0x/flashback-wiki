"use client";

import { useToast } from "@/app/_composents/toast/ToastProvider";
import { FEEDBACK_CATEGORIES, type FeedbackType } from "@/lib/feedback-categories";
import { cn } from "@/lib/utils";
import { MessageSquareWarning } from "lucide-react";
import { useState } from "react";

const MIN = 5;

const field =
  "rounded-md border border-[#4D3F63] bg-[#130D1A] px-3 py-2 text-[13px] text-[#F4EEFF] outline-none focus:border-[#7C3AED]";

export default function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<FeedbackType>("bug");
  const [categorie, setCategorie] = useState("");
  const [message, setMessage] = useState("");
  const [etapes, setEtapes] = useState("");
  const [discord, setDiscord] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [sending, setSending] = useState(false);
  const toast = useToast();

  async function submit() {
    setSending(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          categorie,
          message,
          etapes,
          discord,
          website,
          page: window.location.href,
        }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error ?? "Envoi impossible");
      toast({
        tone: "success",
        title: "Merci !",
        text: type === "bug" ? "Bug signalé à l'équipe." : "Suggestion transmise à l'équipe.",
      });
      setOpen(false);
      setMessage("");
      setEtapes("");
      setCategorie("");
    } catch (err) {
      toast({
        tone: "error",
        title: "Envoi impossible",
        text: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSending(false);
    }
  }

  const tab = (t: FeedbackType, label: string) => (
    <button
      type="button"
      onClick={() => {
        setType(t);
        setCategorie("");
      }}
      aria-pressed={type === t}
      className={cn(
        "flex-1 rounded-md border px-3 py-1.5 text-[13px] font-semibold",
        type === t
          ? "border-[#7C3AED] bg-[#7C3AED]/15 text-[#F4EEFF]"
          : "border-[#4D3F63] text-[#D6CBE6] hover:border-[#9486AB]",
      )}
    >
      {label}
    </button>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Signaler un bug ou faire une suggestion"
        className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-[15px] font-semibold text-soft transition-colors hover:bg-raise hover:text-foreground sm:px-2"
      >
        <MessageSquareWarning className="h-5 w-5" aria-hidden />
        <span className="sm:hidden">Signaler un souci</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Report"
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-md flex-col gap-3 rounded-xl border border-[#3B2F4D] bg-[#1F172B] p-4"
          >
            <p className="m-0 text-[14px] font-bold text-[#F4EEFF]">Report</p>
            <div className="flex gap-2">
              {tab("bug", "🐛 Bug")}
              {tab("suggestion", "💡 Suggestion")}
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9486AB]">
                {type === "bug" ? "Où est le problème ?" : "Sujet de l'idée"}
              </span>
              <select
                value={categorie}
                onChange={(e) => setCategorie(e.target.value)}
                aria-label="Catégorie"
                className={field}
              >
                <option value="">— Choisir —</option>
                {FEEDBACK_CATEGORIES[type].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={1500}
              placeholder={type === "bug" ? "Décris le bug" : "Décris ton idée"}
              aria-label="Message"
              className={cn(field, "h-24 resize-none")}
            />
            {message.trim().length < MIN && (
              <p className="m-0 text-[11px] text-[#9486AB]">
                Minimum {MIN} caractères ({message.trim().length}/{MIN}).
              </p>
            )}
            {type === "bug" && (
              <textarea
                value={etapes}
                onChange={(e) => setEtapes(e.target.value)}
                maxLength={1000}
                placeholder="Étapes pour reproduire (optionnel)"
                aria-label="Étapes pour reproduire"
                className={cn(field, "h-16 resize-none")}
              />
            )}
            <input
              type="text"
              value={discord}
              onChange={(e) => setDiscord(e.target.value)}
              maxLength={60}
              placeholder="Ton pseudo Discord (optionnel, pour te répondre)"
              aria-label="Pseudo Discord"
              autoComplete="off"
              className={field}
            />
            <p className="m-0 -mt-1 text-[11px] text-[#9486AB]">
              Utilisé uniquement pour te recontacter à propos de ce report.
            </p>
            {/* Honeypot : invisible pour les humains. */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md border border-[#4D3F63] px-3 py-1.5 text-[13px] font-semibold text-[#D6CBE6] hover:border-[#9486AB]"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={sending || !categorie || message.trim().length < MIN}
                className="rounded-md bg-[#7C3AED] px-3 py-1.5 text-[13px] font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
              >
                {sending ? "…" : "Envoyer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
