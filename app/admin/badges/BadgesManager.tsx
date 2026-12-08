"use client";

import { Button, Field, Notice, Panel, TextInput } from "@/app/_composents/admin/ui";
import { CustomBadgePill } from "@/app/_composents/user/badges";
import {
  assignCustomBadge,
  deleteCustomBadge,
  saveCustomBadge,
  unassignCustomBadge,
  type CustomBadgeInput,
} from "@/lib/admin/actions/badges";
import { User, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

type BadgeRow = {
  id: string;
  label: string;
  description: string | null;
  icon: string;
  color: string;
  members: { userProfileId: string; name: string }[];
};

const EMPTY: CustomBadgeInput = { label: "", description: "", icon: "🏅", color: "#8AB4FF" };

export default function BadgesManager({ badges }: { badges: BadgeRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, ok?: string, after?: () => void) {
    start(async () => {
      setError(null);
      setInfo(null);
      const r = await fn();
      if (!r.ok) return setError(r.error ?? "Erreur");
      if (ok) setInfo(ok);
      after?.();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {error && <Notice tone="error">{error}</Notice>}
      {info && <Notice tone="ok">{info}</Notice>}

      <BadgeForm
        title="Nouveau badge"
        initial={EMPTY}
        submitLabel="Créer le badge"
        pending={pending}
        onSubmit={(v, reset) => run(() => saveCustomBadge(null, v), "Badge créé.", reset)}
      />

      {badges.length === 0 ? (
        <p className="text-[13px] text-[#9AA0AA]">Aucun badge pour l’instant.</p>
      ) : (
        badges.map((b) => (
          <BadgeCard key={b.id} badge={b} pending={pending} run={run} />
        ))
      )}
    </div>
  );
}

function BadgeForm({
  title,
  initial,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  title: string;
  initial: CustomBadgeInput;
  submitLabel: string;
  pending: boolean;
  onSubmit: (v: CustomBadgeInput, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const [v, setV] = useState(initial);
  return (
    <Panel legend={title}>
      <div className="grid gap-3 sm:grid-cols-[80px_1fr_100px]">
        <Field label="Emoji">
          <TextInput value={v.icon} onChange={(e) => setV({ ...v, icon: e.target.value })} maxLength={8} />
        </Field>
        <Field label="Nom du badge">
          <TextInput value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} maxLength={30} />
        </Field>
        <Field label="Couleur">
          <input
            type="color"
            value={v.color}
            onChange={(e) => setV({ ...v, color: e.target.value })}
            aria-label="Couleur du badge"
            className="h-10 w-full cursor-pointer rounded-lg border border-[#3A3E47] bg-[#0B0C0F] p-1"
          />
        </Field>
        <Field label="Description (au survol, optionnelle)" className="sm:col-span-3">
          <TextInput
            value={v.description}
            onChange={(e) => setV({ ...v, description: e.target.value })}
            maxLength={120}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <span className="text-[12px] text-[#9AA0AA]">Aperçu :</span>
        <CustomBadgePill badge={{ ...v, label: v.label || "Nom du badge", description: v.description || null }} />
        <span className="ml-auto flex gap-2">
          {onCancel && <Button onClick={onCancel}>Annuler</Button>}
          <Button variant="primary" disabled={pending} onClick={() => onSubmit(v, () => setV(initial))}>
            {submitLabel}
          </Button>
        </span>
      </div>
    </Panel>
  );
}

type RunFn = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: string, after?: () => void) => void;

function BadgeCard({ badge, pending, run }: { badge: BadgeRow; pending: boolean; run: RunFn }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <BadgeForm
        title={`Modifier « ${badge.label} »`}
        initial={{ label: badge.label, description: badge.description ?? "", icon: badge.icon, color: badge.color }}
        submitLabel="Enregistrer"
        pending={pending}
        onCancel={() => setEditing(false)}
        onSubmit={(v) => run(() => saveCustomBadge(badge.id, v), "Badge modifié.", () => setEditing(false))}
      />
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-[#23262D] bg-[#15171B] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <CustomBadgePill badge={badge} />
        {badge.description && <span className="text-[13px] text-[#9AA0AA]">{badge.description}</span>}
        <span className="ml-auto flex gap-2">
          <Button onClick={() => setEditing(true)}>Modifier</Button>
          <Button
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (
                confirm(
                  `Supprimer « ${badge.label} » ? Il sera retiré aux ${badge.members.length} utilisateur(s) qui l’ont.`,
                )
              )
                run(() => deleteCustomBadge(badge.id), "Badge supprimé.");
            }}
          >
            Supprimer
          </Button>
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {badge.members.length === 0 && <span className="text-[13px] text-[#9AA0AA]">Attribué à personne.</span>}
        {badge.members.map((m) => (
          <span
            key={m.userProfileId}
            className="flex items-center gap-1.5 rounded-md border border-[#3A3E47] bg-[#0E0F12] px-2.5 py-1 text-[12px] text-[#C4C7CF]"
          >
            <User className="h-3 w-3" />
            {m.name}
            <button
              type="button"
              aria-label={`Retirer le badge à ${m.name}`}
              disabled={pending}
              onClick={() => run(() => unassignCustomBadge(badge.id, m.userProfileId), "Badge retiré.")}
              className="text-[#9AA0AA] hover:text-[#FF8A8E]"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>

      <AssignUser badgeId={badge.id} pending={pending} run={run} />
    </section>
  );
}

type UserResult = { clerkUserId: string; username: string };

function AssignUser({ badgeId, pending, run }: { badgeId: string; pending: boolean; run: RunFn }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserResult[]>([]);

  useEffect(() => {
    if (!query.trim()) return;
    const t = setTimeout(() => {
      fetch(`/api/admin/users?q=${encodeURIComponent(query.trim())}`)
        .then((r) => r.json())
        .then((d) => setResults(Array.isArray(d) ? d : []))
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const visible = query.trim() ? results : [];

  return (
    <div className="relative max-w-sm">
      <TextInput
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Attribuer à… (rechercher un pseudo)"
        aria-label="Rechercher un utilisateur à qui attribuer le badge"
      />
      {visible.length > 0 && (
        <div className="absolute z-10 mt-1 w-full rounded-md border border-[#3A3E47] bg-[#15171B] shadow-lg">
          {visible.map((u) => (
            <button
              key={u.clerkUserId}
              type="button"
              disabled={pending}
              onClick={() =>
                run(() => assignCustomBadge(badgeId, u.clerkUserId), `Badge attribué à ${u.username}.`, () => {
                  setQuery("");
                  setResults([]);
                })
              }
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#C4C7CF] hover:bg-[#1A1C21]"
            >
              <User className="h-3 w-3 text-[#9AA0AA]" />
              {u.username}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
