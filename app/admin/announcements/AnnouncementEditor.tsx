"use client";

import {
  MentionTextarea,
  type MentionCharacter,
} from "@/app/_composents/MentionTextarea";
import { AnnouncementCard } from "@/app/_composents/user/AnnouncementCard";
import {
  ANNOUNCEMENT_KINDS,
  ANNOUNCEMENT_LIMITS,
  type AnnouncementData,
  type AnnouncementKind,
  type AnnouncementStep,
} from "@/lib/announcements";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

const inputCls =
  "w-full rounded-md border border-border bg-input px-3 py-2 text-[13px] text-text-primary outline-none focus:border-accent";
const areaCls = `${inputCls} min-h-24 resize-y`;

/** Éditeur d'une annonce publique : type, titre, message d'intro et étapes, avec aperçu. */
export default function AnnouncementEditor({
  value,
  onChange,
  characters,
}: {
  value: AnnouncementData;
  onChange: (v: AnnouncementData) => void;
  characters: MentionCharacter[];
}) {
  const set = (patch: Partial<AnnouncementData>) => onChange({ ...value, ...patch });
  const setStep = (i: number, patch: Partial<AnnouncementStep>) =>
    set({ steps: value.steps.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: -1 | 1) => {
    const steps = [...value.steps];
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    [steps[i], steps[j]] = [steps[j], steps[i]];
    set({ steps });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
      <div className="flex min-w-0 flex-col gap-4">
        {/* Type */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-text-secondary">Type</span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ANNOUNCEMENT_KINDS) as AnnouncementKind[]).map((k) => {
              const kind = ANNOUNCEMENT_KINDS[k];
              const on = value.kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => set({ kind: k })}
                  aria-pressed={on}
                  className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors"
                  style={
                    on
                      ? { color: kind.color, background: `${kind.color}1F`, borderColor: `${kind.color}66` }
                      : { color: "var(--color-text-muted, #9AA0AA)", borderColor: "var(--color-border, #2F333B)" }
                  }
                >
                  <span aria-hidden>{kind.icon}</span>
                  {kind.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Titre */}
        <label className="flex flex-col gap-1.5 text-[11px] font-medium text-text-secondary">
          Titre
          <input
            value={value.title}
            onChange={(e) => set({ title: e.target.value })}
            maxLength={ANNOUNCEMENT_LIMITS.title}
            placeholder="Mise à jour du wiki, Maintenance ce soir, Event du week-end…"
            className={inputCls}
          />
        </label>

        {/* Message d'intro */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-text-secondary">
            Message (première page, optionnel s&apos;il y a des étapes)
          </span>
          <MentionTextarea
            value={value.intro}
            onChange={(v) => set({ intro: v })}
            characters={characters}
            placeholder="Quelques mots d'introduction. Tape @ pour mentionner un personnage."
            className={areaCls}
          />
        </div>

        {/* Étapes */}
        <div className="flex flex-col gap-3">
          <span className="text-[11px] font-medium text-text-secondary">
            Étapes ({value.steps.length}/{ANNOUNCEMENT_LIMITS.steps})
          </span>
          {value.steps.map((s, i) => (
            <div key={i} className="flex flex-col gap-2.5 rounded-xl border border-border bg-elevated p-3">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-text-primary">Étape {i + 1}</span>
                <span className="ml-auto flex gap-1">
                  <IconBtn label="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn label="Descendre" disabled={i === value.steps.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    label="Supprimer l'étape"
                    danger
                    onClick={() => set({ steps: value.steps.filter((_, k) => k !== i) })}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </IconBtn>
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  value={s.icon}
                  onChange={(e) => setStep(i, { icon: e.target.value })}
                  maxLength={ANNOUNCEMENT_LIMITS.icon}
                  placeholder="📜"
                  aria-label={`Emoji de l'étape ${i + 1}`}
                  className={`${inputCls} w-16 text-center`}
                />
                <input
                  value={s.title}
                  onChange={(e) => setStep(i, { title: e.target.value })}
                  maxLength={ANNOUNCEMENT_LIMITS.stepTitle}
                  placeholder="Titre de l'étape"
                  aria-label={`Titre de l'étape ${i + 1}`}
                  className={inputCls}
                />
              </div>
              <MentionTextarea
                value={s.text}
                onChange={(v) => setStep(i, { text: v })}
                characters={characters}
                placeholder="Texte de l'étape. Tape @ pour mentionner un personnage."
                className={areaCls}
              />
            </div>
          ))}
          <button
            type="button"
            disabled={value.steps.length >= ANNOUNCEMENT_LIMITS.steps}
            onClick={() => set({ steps: [...value.steps, { icon: "", title: "", text: "" }] })}
            className="flex w-fit items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-[12px] font-medium text-text-secondary transition-colors hover:bg-elevated hover:text-text-primary disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajouter une étape
          </button>
        </div>
      </div>

      {/* Aperçu */}
      <div className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-4 lg:self-start">
        <span className="text-[11px] font-medium text-text-secondary">Aperçu</span>
        <div className="rounded-xl border border-dashed border-border bg-black/40 p-4">
          <AnnouncementCard
            data={{ ...value, title: value.title.trim() || "Titre de l'annonce" }}
            onDone={() => {}}
          />
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-7 w-7 items-center justify-center rounded-md border border-border text-text-muted transition-colors disabled:opacity-40 ${
        danger ? "hover:border-red-500/30 hover:text-red-400" : "hover:bg-card hover:text-text-primary"
      }`}
    >
      {children}
    </button>
  );
}
