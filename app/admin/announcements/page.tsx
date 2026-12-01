"use client";

import { PageHeader } from "@/app/_composents/admin/ui";
import { MentionText } from "@/app/_composents/MentionText";
import {
  MentionTextarea,
  type MentionCharacter,
} from "@/app/_composents/MentionTextarea";
import {
  ANNOUNCEMENT_KINDS,
  emptyAnnouncement,
  parseAnnouncement,
  serializeAnnouncement,
  validateAnnouncement,
  type AnnouncementData,
} from "@/lib/announcements";
import { Plus, Trash2, User, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import AnnouncementEditor from "./AnnouncementEditor";
import {
  createAnnouncement,
  sendAdminMessage,
  deleteAnnouncement,
  toggleAnnouncementActive,
  updateAnnouncement,
} from "./actions";

type Announcement = {
  id: string;
  message: string;
  active: boolean;
  createdAt: string;
};

type UserResult = {
  clerkUserId: string;
  username: string;
  avatarUrl: string | null;
};

type Target = "all" | "user";

export default function AdminAnnouncementsPage() {
  const [data, setData] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<AnnouncementData>(emptyAnnouncement());
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [mentionable, setMentionable] = useState<MentionCharacter[]>([]);

  const [target, setTarget] = useState<Target>("all");
  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState<UserResult[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<UserResult[]>([]);
  const [sentFeedback, setSentFeedback] = useState<string | null>(null);
  // Modification d'une annonce existante (null = nouvelle annonce).
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resend, setResend] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  function load() {
    fetch("/api/admin/announcements")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      });
  }

  useEffect(() => {
    load();
    fetch("/api/admin/mentionable")
      .then((r) => r.json())
      .then((d) => setMentionable(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!userQuery.trim()) return;
    const t = setTimeout(() => {
      fetch(`/api/admin/users?q=${encodeURIComponent(userQuery.trim())}`)
        .then((r) => r.json())
        .then((d) => setUserResults(Array.isArray(d) ? d : []));
    }, 300);
    return () => clearTimeout(t);
  }, [userQuery]);

  // Déjà choisis : on ne les propose plus.
  const visibleResults = userQuery.trim()
    ? userResults.filter((u) => !selectedUsers.some((s) => s.clerkUserId === u.clerkUserId))
    : [];

  function startEdit(a: Announcement) {
    setEditingId(a.id);
    setResend(false);
    setTarget("all");
    setDraft(parseAnnouncement(a.message));
    setFormError(null);
    setSentFeedback(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setResend(false);
    setDraft(emptyAnnouncement());
    setFormError(null);
  }

  async function handleCreate() {
    setFormError(null);
    if (target === "user") {
      if (!message.trim() || selectedUsers.length === 0) return;
    } else {
      const problem = validateAnnouncement(draft);
      if (problem) return setFormError(problem);
    }

    setSending(true);
    let sent = 0;
    try {
      if (editingId) {
        await updateAnnouncement(editingId, serializeAnnouncement(draft), resend);
      } else if (target === "all") {
        await createAnnouncement(serializeAnnouncement(draft));
      } else {
        sent = await sendAdminMessage(message, selectedUsers.map((u) => u.clerkUserId));
      }
      setSentFeedback(
        editingId
          ? "Annonce modifiée."
          : target === "user"
            ? sent === 1
              ? `Message envoyé à ${selectedUsers[0]?.username}.`
              : `Message envoyé à ${sent} utilisateurs.`
            : "Annonce publiée pour tout le monde.",
      );
      setEditingId(null);
      setResend(false);
      setMessage("");
      setDraft(emptyAnnouncement());
      setSelectedUsers([]);
      setUserQuery("");
      setUserResults([]);
      if (target === "all") load();
      setTimeout(() => setSentFeedback(null), 4000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Publication impossible.");
    } finally {
      setSending(false);
    }
  }

  async function handleToggle(id: string, active: boolean) {
    setPending((p) => ({ ...p, [id]: true }));
    try {
      await toggleAnnouncementActive(id, active);
      load();
    } finally {
      setPending((p) => ({ ...p, [id]: false }));
    }
  }

  async function handleDelete(id: string) {
    setPending((p) => ({ ...p, [id]: true }));
    try {
      await deleteAnnouncement(id);
      if (id === editingId) cancelEdit();
      load();
    } finally {
      setPending((p) => ({ ...p, [id]: false }));
    }
  }

  return (
    <div className="flex flex-col gap-4 min-h-0">
      <PageHeader
        title="Annonces"
        meta="Envoie une notification pop-up publique, ou un message privé à un seul utilisateur."
      />

      <div className="p-6 space-y-6">
        {/* Formulaire */}
        <div ref={formRef} className="rounded-xl border border-border bg-card p-4 space-y-3">
          {editingId && (
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-[12px] text-accent-light">
              <span className="font-semibold">Modification d&apos;une annonce existante</span>
              <label className="flex cursor-pointer items-center gap-1.5 text-text-secondary">
                <input
                  type="checkbox"
                  checked={resend}
                  onChange={(e) => setResend(e.target.checked)}
                  className="accent-[#2F6FEB]"
                />
                La réafficher à tout le monde, même à ceux qui l&apos;ont déjà vue
              </label>
              <button
                type="button"
                onClick={cancelEdit}
                className="ml-auto rounded-md border border-border px-2 py-1 text-text-muted hover:text-text-primary"
              >
                Annuler la modification
              </button>
            </div>
          )}
          {/* Destinataire */}
          <div className={`flex gap-1.5 ${editingId ? "hidden" : ""}`}>
            {[
              { key: "all" as const, label: "Tout le monde" },
              { key: "user" as const, label: "Un utilisateur" },
            ].map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTarget(key)}
                className={`rounded-md border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  target === key
                    ? "border-accent/40 bg-accent/10 text-accent-light"
                    : "border-border bg-muted text-muted-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {target === "user" && (
            <div className="flex flex-col gap-1.5">
              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedUsers.map((u) => (
                    <span
                      key={u.clerkUserId}
                      className="flex items-center gap-1.5 rounded-md border border-border bg-elevated px-2.5 py-1 text-[12px] text-text-secondary"
                    >
                      <User className="h-3 w-3" />
                      {u.username}
                      <button
                        type="button"
                        aria-label={`Retirer ${u.username}`}
                        onClick={() =>
                          setSelectedUsers((list) => list.filter((x) => x.clerkUserId !== u.clerkUserId))
                        }
                        className="text-text-muted hover:text-text-primary"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="relative">
                <input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder={
                    selectedUsers.length > 0
                      ? "Ajouter un autre destinataire…"
                      : "Rechercher un pseudo du wiki..."
                  }
                  className="w-full rounded-md border border-border bg-input px-3 py-2 text-[13px] text-text-primary outline-none focus:border-accent"
                />
                {visibleResults.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full rounded-md border border-border bg-card shadow-lg">
                    {visibleResults.map((u) => (
                      <button
                        key={u.clerkUserId}
                        type="button"
                        onClick={() => {
                          setSelectedUsers((list) => [...list, u]);
                          setUserQuery("");
                          setUserResults([]);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-text-secondary hover:bg-elevated"
                      >
                        <User className="h-3 w-3 text-muted-foreground" />
                        {u.username}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          {target === "all" ? (
            <AnnouncementEditor value={draft} onChange={setDraft} characters={mentionable} />
          ) : (
            <>
              <MentionTextarea
                value={message}
                onChange={setMessage}
                characters={mentionable}
                placeholder="Ton message privé pour cet utilisateur..."
                className="min-h-28 w-full resize-y rounded-md border border-border bg-input px-3 py-2 text-[13px] text-text-primary outline-none focus:border-accent"
              />
              {message.trim() && (
                <div className="rounded-md border border-dashed border-border bg-elevated px-3 py-2">
                  <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    Aperçu
                  </p>
                  <p className="m-0 whitespace-pre-wrap text-[13px] text-text-secondary">
                    <MentionText text={message} links />
                  </p>
                </div>
              )}
            </>
          )}
          <button
            onClick={handleCreate}
            disabled={
              sending ||
              (target === "user" ? !message.trim() || selectedUsers.length === 0 : !draft.title.trim())
            }
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 transition-colors disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {sending
              ? "…"
              : editingId
                ? "Enregistrer les modifications"
                : target === "all"
                  ? "Publier l'annonce"
                  : selectedUsers.length > 1
                    ? `Envoyer à ${selectedUsers.length} utilisateurs`
                    : "Envoyer le message"}
          </button>

          {formError && <p className="text-[12px] text-red-400">{formError}</p>}
          {sentFeedback && (
            <p className="text-[11px] text-green-400">{sentFeedback}</p>
          )}
        </div>

        {/* Liste des annonces publiques */}
        <div className="space-y-2">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Annonces publiques
          </p>
          {loading ? (
            Array.from({ length: 2 }).map((_, i) => (
              <div
                key={i}
                className="h-16 rounded-xl border border-border bg-card animate-pulse"
              />
            ))
          ) : data.length === 0 ? (
            <p className="text-sm text-text-muted">
              Aucune annonce pour l&apos;instant.
            </p>
          ) : (
            data.map((a) => (
              <div
                key={a.id}
                className="flex items-start gap-3 rounded-xl border border-border bg-card p-3"
              >
                <div className="flex-1 min-w-0">
                  <AnnouncementSummary message={a.message} />
                  <p className="text-[10px] text-text-muted mt-1.5">
                    {new Date(a.createdAt).toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                    {!a.active && (
                      <span className="ml-2 rounded-full border border-border px-1.5 py-0.5 text-[9px]">
                        Désactivée
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => startEdit(a)}
                    className="rounded-md border border-border px-2 py-1 text-[11px] text-text-muted hover:text-text-primary hover:bg-elevated transition-colors"
                  >
                    Modifier
                  </button>
                  <button
                    onClick={() => handleToggle(a.id, !a.active)}
                    disabled={pending[a.id]}
                    className="rounded-md border border-border px-2 py-1 text-[11px] text-text-muted hover:text-text-primary hover:bg-elevated transition-colors disabled:opacity-50"
                  >
                    {a.active ? "Désactiver" : "Activer"}
                  </button>
                  <button
                    onClick={() => handleDelete(a.id)}
                    disabled={pending[a.id]}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-text-muted hover:text-red-400 hover:border-red-500/30 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/** Résumé d'une annonce dans la liste : type, titre, début du message et nombre d'étapes. */
function AnnouncementSummary({ message }: { message: string }) {
  const d = parseAnnouncement(message);
  const kind = ANNOUNCEMENT_KINDS[d.kind];
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
          style={{ color: kind.color, background: `${kind.color}1F` }}
        >
          {kind.label}
        </span>
        <span className="text-[13px] font-semibold text-text-primary">{d.title}</span>
        {d.steps.length > 0 && (
          <span className="text-[11px] text-text-muted">
            {d.steps.length} étape{d.steps.length > 1 ? "s" : ""}
          </span>
        )}
      </div>
      {d.intro && (
        <p className="m-0 line-clamp-2 whitespace-pre-wrap text-[12px] text-text-secondary">
          <MentionText text={d.intro} links />
        </p>
      )}
    </div>
  );
}
