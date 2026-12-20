"use client";

import { MentionText } from "@/app/_composents/MentionText";
import ProposeMenu from "@/app/_composents/proposal/ProposeMenu";
import { useToast } from "@/app/_composents/toast/ToastProvider";
import { CreateCharacterDialog } from "@/app/_composents/user/CreateCharacterWizard";
import { SuggestionThread, type ThreadMessage } from "@/app/_composents/user/SuggestionThread";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { anton } from "@/lib/fonts";
import type { SummaryLine } from "@/lib/suggestion-summary";
import type { ParcoursPassage } from "@/lib/suggestion-kinds";
import { cn, splitDescription } from "@/lib/utils";
import { ChevronDown, FilePenLine } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { replyToSuggestion, withdrawSuggestion } from "./actions";

export type ProfileSuggestion = {
  id: string;
  nom: string;
  kindLabel: string;
  kindColor: string;
  kind: string;
  characterId: string | null;
  createdAt: string;
  reviewedAt: string | null;
  claimed: boolean;
  lines: SummaryLine[];
  draft: {
    nom: string | null;
    groupe: string | null;
    grade: string | null;
    section: string | null;
    description: string | null;
    role: string | null;
    etatVie: string | null;
    joueur: string | null;
    versionId: string | null;
    lienReddif: string | null;
    imageUrl: string | null;
    note: string | null;
    groupeAutre: string | null;
    gradeAutre: string | null;
    versionMetier?: string | null;
    versionAutre?: string | null;
    parcours?: ParcoursPassage[] | null;
  } | null;
  status: string;
  rejectReason: string | null;
  moderatorMessage: string | null;
  messages: ThreadMessage[];
};

const STATUS_STYLE: Record<string, { color: string; label: string }> = {
  pending: { color: "#F6B26B", label: "En attente" },
  accepted: { color: "#6EE7A0", label: "Acceptée" },
  rejected: { color: "#FF8A8E", label: "Refusée" },
};

const NEW_DRAFT_KEY = "proposal-draft:new";

const waitingForMe = (s: ProfileSuggestion) =>
  s.status === "pending" && s.messages[s.messages.length - 1]?.fromAdmin === true;

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR");
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function since(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86_400_000);
  if (days <= 0) return "aujourd’hui";
  if (days === 1) return "hier";
  return `il y a ${days} jours`;
}

type NewDraft = { nom: string; savedAt: number | null };

function readNewDraft(): NewDraft | null {
  try {
    const raw = localStorage.getItem(NEW_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as { form?: { nom?: string }; savedAt?: number };
    return { nom: d.form?.nom?.trim() || "Sans nom", savedAt: d.savedAt ?? null };
  } catch {
    return null;
  }
}

/** Reprend une proposition dans un brouillon local : fiche existante ou nouveau personnage. */
function saveAsDraft(s: ProfileSuggestion) {
  const d = s.draft;
  if (!d) return;
  // Métier et groupe des anciennes propositions (un seul de chaque) : repris comme passages du parcours.
  const parcours: ParcoursPassage[] = [
    ...(d.groupe
      ? [
          {
            kind: "metier" as const,
            groupe: d.groupe,
            versionId: d.versionMetier ?? d.versionId ?? null,
            grade: d.grade,
            section: d.section,
            note: null,
          },
        ]
      : []),
    ...(d.groupeAutre
      ? [
          {
            kind: "groupe" as const,
            groupe: d.groupeAutre,
            versionId: d.versionAutre ?? d.versionId ?? null,
            grade: d.gradeAutre,
            section: null,
            note: null,
          },
        ]
      : []),
    ...(d.parcours ?? []),
  ];
  try {
    if (s.characterId) {
      const parts = splitDescription(d.description ?? "");
      const entries: Record<string, string | null> = {
        nom: d.nom,
        role: d.role,
        etatVie: d.etatVie,
        joueur: d.joueur,
        versionId: d.versionId,
        lienReddif: d.lienReddif,
        ...(d.description
          ? { histoire: parts.histoire, prison: parts.prison, mort: parts.mort }
          : {}),
      };
      const values = Object.fromEntries(Object.entries(entries).filter(([, v]) => v));
      localStorage.setItem(
        `proposal-draft:${s.characterId}`,
        JSON.stringify({ values, imageUrl: d.imageUrl, note: d.note ?? "", parcours }),
      );
    } else {
      localStorage.setItem(
        NEW_DRAFT_KEY,
        JSON.stringify({
          form: {
            nom: d.nom ?? "",
            role: d.role ?? "",
            etatVie: d.etatVie ?? "",
            joueur: d.joueur ?? "",
            versionId: d.versionId ?? "",
            lienReddif: d.lienReddif ?? "",
            description: d.description ?? "",
            note: d.note ?? "",
          },
          imageUrl: d.imageUrl,
          parcours,
          savedAt: Date.now(),
        }),
      );
    }
  } catch {
    /* stockage indisponible */
  }
}

type Filter = "tous" | "a_traiter" | "pending" | "accepted" | "rejected";

export default function ProposalsSection({
  suggestions,
  onChange,
}: {
  suggestions: ProfileSuggestion[];
  onChange: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("tous");
  const [draft, setDraft] = useState<NewDraft | null>(null);
  const [wizard, setWizard] = useState(false);

  // Brouillon du formulaire « nouveau personnage » : localStorage, lisible côté client seulement.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(readNewDraft());
  }, []);

  const count = (f: Filter) =>
    suggestions.filter((s) =>
      f === "tous"
        ? true
        : f === "a_traiter"
          ? waitingForMe(s)
          : s.status === f,
    ).length;
  const options: { value: Filter; label: string }[] = [
    { value: "tous", label: `Toutes (${count("tous")})` },
    { value: "a_traiter", label: `À traiter par moi (${count("a_traiter")})` },
    { value: "pending", label: `En attente (${count("pending")})` },
    { value: "accepted", label: `Acceptées (${count("accepted")})` },
    { value: "rejected", label: `Refusées (${count("rejected")})` },
  ];
  const shown = suggestions.filter((s) =>
    filter === "tous"
      ? true
      : filter === "a_traiter"
        ? waitingForMe(s)
        : s.status === filter,
  );

  function closeWizard() {
    setWizard(false);
    setDraft(readNewDraft());
  }
  function dropDraft() {
    try {
      localStorage.removeItem(NEW_DRAFT_KEY);
    } catch {
      /* sans importance */
    }
    setDraft(null);
  }

  return (
    <section id="propositions" aria-labelledby="props-h" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="props-h"
          className={cn(anton.className, "m-0 text-[28px] uppercase tracking-[0.02em]")}
        >
          Mes propositions
        </h2>
        <ProposeMenu />
      </div>

      {suggestions.length > 0 && (
        <Select
          value={filter}
          items={options}
          onValueChange={(v) => setFilter((v as Filter) ?? "tous")}
        >
          <SelectTrigger aria-label="Filtrer mes propositions" className="min-w-56 font-semibold">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start">
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {draft && filter === "tous" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-dashed border-[#3A3E47] px-4 py-3">
          <div className="flex items-center gap-2.5 text-[14px]">
            <FilePenLine className="h-4 w-4 text-[#9AA0AA]" aria-hidden />
            <span className="font-semibold text-[#ECECEE]">{draft.nom}</span>
            <span className="text-[13px] text-[#9AA0AA]">
              nouveau personnage · brouillon
              {draft.savedAt ? ` enregistré ${since(draft.savedAt)}` : ""}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setWizard(true)}
              className="min-h-9 rounded-md border border-[#2D70E9] bg-[#1A2332] px-3 text-[13px] font-bold text-[#ECECEE] hover:bg-[#1F2B44]"
            >
              Reprendre
            </button>
            <button
              type="button"
              onClick={dropDraft}
              className="min-h-9 rounded-md border border-[#3A3E47] px-3 text-[13px] text-[#9AA0AA] hover:text-[#ECECEE]"
            >
              Supprimer
            </button>
          </div>
        </div>
      )}
      {wizard && <CreateCharacterDialog onClose={closeWizard} />}

      {suggestions.length === 0 && !draft ? (
        <p className="rounded-[10px] border border-dashed border-[#3A3E47] px-5 py-8 text-center text-[13px] text-[#9AA0AA]">
          Aucune proposition envoyée pour l&apos;instant.
        </p>
      ) : shown.length === 0 ? (
        suggestions.length > 0 && (
          <p className="rounded-[10px] border border-dashed border-[#3A3E47] px-5 py-6 text-center text-[13px] text-[#9AA0AA]">
            Aucune proposition ne correspond à ce filtre.
          </p>
        )
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {shown.map((s) => (
            <SuggestionCard
              key={s.id}
              s={s}
              onChange={onChange}
              onDraft={(next) => {
                saveAsDraft(s);
                if (!s.characterId) setDraft(next);
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function SuggestionCard({
  s,
  onChange,
  onDraft,
}: {
  s: ProfileSuggestion;
  onChange: () => void;
  onDraft: (d: NewDraft) => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(waitingForMe(s));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const style = STATUS_STYLE[s.status] ?? STATUS_STYLE.pending;
  const waiting = waitingForMe(s);
  const canEdit = s.kind === "character" && !!s.draft;
  const fields =
    s.kind === "character" && s.characterId
      ? ` · ${s.lines.length} champ${s.lines.length > 1 ? "s" : ""}`
      : "";

  async function withdraw(forEdit: boolean) {
    setBusy(true);
    try {
      await withdrawSuggestion(s.id, forEdit);
      onChange();
    } catch (err) {
      toast({
        tone: "error",
        title: "Action impossible",
        text: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  /** Reprend la proposition dans le formulaire : fiche (mode proposition) ou assistant de création. */
  async function reuse(withdrawFirst: boolean) {
    if (withdrawFirst) {
      setBusy(true);
      try {
        await withdrawSuggestion(s.id, true);
      } catch (err) {
        setBusy(false);
        toast({
          tone: "error",
          title: "Action impossible",
          text: err instanceof Error ? err.message : undefined,
        });
        return;
      }
      setBusy(false);
    }
    onDraft({ nom: s.draft?.nom?.trim() || "Sans nom", savedAt: Date.now() });
    if (s.characterId) router.push(`/personnages/${s.characterId}`);
    else {
      toast({
        tone: "success",
        title: "Proposition reprise en brouillon",
        text: "Clique sur « Reprendre » en haut de la liste pour la modifier.",
      });
      onChange();
    }
  }

  return (
    <li className="rounded-[10px] border border-[#23262D] bg-[#15171B]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ChevronDown
            className={cn("h-4 w-4 shrink-0 text-[#6E7380] transition-transform", open && "rotate-180")}
            aria-hidden
          />
          <span className="flex flex-wrap items-baseline gap-x-2 text-[14px] font-semibold text-[#ECECEE]">
            {s.nom}
            <span className="text-[10px] font-bold tracking-widest" style={{ color: s.kindColor }}>
              {s.kindLabel}
              {fields.toUpperCase()}
            </span>
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {s.status === "accepted" && s.characterId && (
            <Link
              href={`/personnages/${s.characterId}`}
              className="text-[13px] text-[#8AB4FF] hover:underline"
            >
              voir la fiche ↗
            </Link>
          )}
          <span className="text-[13px] text-[#9AA0AA]">{fmtDate(s.createdAt)}</span>
          {waiting && (
            <span className="rounded-full bg-[#13213A] px-2 py-0.5 text-[11px] font-bold text-[#8AB4FF]">
              Réponse attendue
            </span>
          )}
          <span
            className="rounded-full border px-2 py-0.5 text-[11px] font-bold"
            style={{ color: style.color, borderColor: `${style.color}60` }}
          >
            {style.label}
          </span>
        </div>
      </div>

      {open && (
        <div className="flex flex-col gap-3 border-t border-[#23262D] px-4 py-3">
          {s.status === "pending" && <Timeline s={s} />}

          {s.lines.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-1 rounded-lg bg-[#101216] px-3 py-2.5 p-0 text-[13px]">
              {s.lines.map((l) => (
                <li key={l.label} className="text-[#C4C7CF]">
                  <span className="text-[#9AA0AA]">{l.label} : </span>
                  {l.before ? (
                    <>
                      <span className="text-[#9AA0AA]">{l.before}</span>
                      <span className="text-[#6E7380]"> → </span>
                    </>
                  ) : (
                    <span className="text-[#6E7380]">+ </span>
                  )}
                  <span className="break-words text-[#ECECEE]">{l.after}</span>
                </li>
              ))}
            </ul>
          )}

          {s.status === "rejected" && (s.rejectReason || s.moderatorMessage) && (
            <div className="flex flex-col gap-0.5 text-[13px] text-[#C4C7CF]">
              {s.rejectReason && (
                <span>
                  Motif : <span className="text-[#FF8A8E]">{s.rejectReason}</span>
                </span>
              )}
              {s.moderatorMessage && (
                <span className="break-words">
                  <MentionText text={s.moderatorMessage} links />
                </span>
              )}
            </div>
          )}

          {s.status === "pending" && s.messages.length > 0 && (
            <Conversation s={s} onSent={onChange} />
          )}

          <div className="flex flex-wrap gap-2">
            {s.status === "pending" && canEdit && (
              <button
                type="button"
                disabled={busy}
                onClick={() => reuse(true)}
                className="min-h-9 rounded-md border border-[#3A3E47] px-3 text-[13px] font-semibold text-[#ECECEE] hover:border-[#6E7380] disabled:opacity-50"
              >
                Modifier ma proposition
              </button>
            )}
            {s.status === "pending" &&
              (confirm ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => withdraw(false)}
                    className="min-h-9 rounded-md border border-[#FF8A8E60] px-3 text-[13px] font-semibold text-[#FF8A8E] disabled:opacity-50"
                  >
                    {busy ? "Retrait…" : "Confirmer le retrait"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm(false)}
                    className="min-h-9 px-2 text-[13px] text-[#9AA0AA] hover:text-[#ECECEE]"
                  >
                    Annuler
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirm(true)}
                  className="min-h-9 rounded-md border border-[#3A3E47] px-3 text-[13px] text-[#9AA0AA] hover:text-[#FF8A8E]"
                >
                  Retirer
                </button>
              ))}
            {s.status === "rejected" && canEdit && (
              <button
                type="button"
                onClick={() => reuse(false)}
                className="min-h-9 rounded-md border border-[#2D70E9] bg-[#1A2332] px-3 text-[13px] font-bold text-[#ECECEE] hover:bg-[#1F2B44]"
              >
                Reproposer
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** Suivi : envoyée → prise en charge → question → décision. */
function Timeline({ s }: { s: ProfileSuggestion }) {
  const asked = s.messages.find((m) => m.fromAdmin);
  const steps: { label: string; sub: string | null; done: boolean }[] = [
    { label: "Envoyée", sub: fmtDate(s.createdAt), done: true },
    { label: "Prise en charge", sub: null, done: s.claimed || s.messages.length > 0 },
  ];
  if (asked) {
    steps.push({
      label: "Question de la modération",
      sub: `${fmtDate(asked.createdAt)} · ${fmtTime(asked.createdAt)}`,
      done: true,
    });
  }
  steps.push({ label: "Décision", sub: null, done: false });

  return (
    <ol className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0" aria-label="Suivi">
      {steps.map((st) => (
        <li key={st.label} className="flex items-start gap-2 text-[12px]">
          <span
            aria-hidden
            className={cn(
              "mt-1 h-2 w-2 shrink-0 rounded-full",
              st.done ? "bg-[#6EE7A0]" : "border border-[#6E7380]",
            )}
          />
          <span className="flex flex-col">
            <span className={st.done ? "font-semibold text-[#ECECEE]" : "text-[#9AA0AA]"}>
              {st.label}
            </span>
            {st.sub && <span className="text-[#9AA0AA]">{st.sub}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Questions de la modération sur une proposition en attente, et réponse de l'auteur. */
function Conversation({ s, onSent }: { s: ProfileSuggestion; onSent: () => void }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const toast = useToast();
  const waiting = waitingForMe(s);

  async function send() {
    if (!text.trim()) return;
    setSending(true);
    try {
      await replyToSuggestion(s.id, text);
      setText("");
      onSent();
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

  return (
    <div className="flex flex-col gap-2">
      <SuggestionThread messages={s.messages} viewer="author" />
      {waiting ? (
        <div className="flex flex-col gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={3}
            aria-label="Ta réponse à la modération"
            placeholder="Ta réponse à la modération…"
            className="resize-y rounded-md border border-[#3A3E47] bg-[#0E0F12] px-3 py-2 text-[14px] text-[#ECECEE] placeholder-[#6E7380] outline-none focus:border-[#2F6FEB]"
          />
          <button
            onClick={send}
            disabled={sending || !text.trim()}
            className="min-h-11 w-fit rounded-md bg-[#2F6FEB] px-4 text-[14px] font-bold text-white hover:bg-[#4A82F0] disabled:opacity-50"
          >
            {sending ? "Envoi…" : "Répondre"}
          </button>
        </div>
      ) : (
        <p className="m-0 text-[12px] text-[#9AA0AA]">
          Réponse envoyée, la modération reviendra vers toi.
        </p>
      )}
    </div>
  );
}
