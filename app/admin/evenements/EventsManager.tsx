"use client";

import { Button, Field, Notice, Panel, Select, TextInput } from "@/app/_composents/admin/ui";
import {
  deleteSiteEvent,
  saveSiteEvent,
  setSiteEventEnabled,
  type SiteEventInput,
} from "@/lib/admin/actions/events";
import { DECOR_KINDS } from "@/lib/site-event-kinds";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Status = "live" | "upcoming" | "past" | "hidden";

type EventRow = {
  id: string;
  name: string;
  decor: string;
  startsAt: string;
  endsAt: string;
  earnUntil: string | null;
  bannerText: string;
  enabled: boolean;
  status: Status;
  reward: string;
};

type RewardOption = { value: string; label: string };

/** Valeurs du formulaire : dates au jour près (heure locale), fins incluses. */
type FormValues = {
  name: string;
  decor: string;
  start: string;
  end: string;
  earnEnd: string;
  bannerText: string;
  enabled: boolean;
  reward: string;
};

const STATUS: Record<Status, { label: string; cls: string }> = {
  live: { label: "Affiché en ce moment", cls: "bg-[#0F2218] text-[#7FF0B0]" },
  upcoming: { label: "À venir", cls: "bg-[#2B1A4D] text-[#CDB4FF]" },
  past: { label: "Terminé", cls: "bg-[#2A2038] text-[#B9ABCF]" },
  hidden: { label: "En cours, masqué", cls: "bg-[#2A2113] text-[#F6B26B]" },
};

const pad = (n: number) => String(n).padStart(2, "0");
const DAY = 24 * 60 * 60 * 1000;

/** ISO → jour local « AAAA-MM-JJ » ; `inclusive` : la fin stockée est exclue, on montre la veille. */
function toDay(iso: string | null, inclusive = false): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() - (inclusive ? DAY : 0));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Jour local → ISO à minuit ; `inclusive` : on passe au lendemain minuit (fin exclue). */
function toIso(day: string, inclusive = false): string {
  const d = new Date(`${day}T00:00:00`);
  if (inclusive) d.setDate(d.getDate() + 1);
  return d.toISOString();
}

function formatDay(iso: string, inclusive = false): string {
  return new Date(new Date(iso).getTime() - (inclusive ? DAY : 0)).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const EMPTY: FormValues = {
  name: "",
  decor: "noel",
  start: "",
  end: "",
  earnEnd: "",
  bannerText: "",
  enabled: true,
  reward: "",
};

function toForm(e: EventRow): FormValues {
  return {
    name: e.name,
    decor: e.decor,
    start: toDay(e.startsAt),
    end: toDay(e.endsAt, true),
    earnEnd: toDay(e.earnUntil, true),
    bannerText: e.bannerText,
    enabled: e.enabled,
    reward: e.reward,
  };
}

function toInput(v: FormValues): SiteEventInput | string {
  if (!v.start || !v.end) return "Choisis une date de début et de fin.";
  return {
    name: v.name,
    decor: v.decor,
    startsAt: toIso(v.start),
    endsAt: toIso(v.end, true),
    earnUntil: v.earnEnd ? toIso(v.earnEnd, true) : null,
    bannerText: v.bannerText,
    enabled: v.enabled,
    reward: v.reward,
  };
}

export default function EventsManager({ events, rewards }: { events: EventRow[]; rewards: RewardOption[] }) {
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

  function submit(id: string | null, v: FormValues, ok: string, after?: () => void) {
    const input = toInput(v);
    if (typeof input === "string") return setError(input);
    run(() => saveSiteEvent(id, input), ok, after);
  }

  return (
    <div className="flex flex-col gap-5">
      {error && <Notice tone="error">{error}</Notice>}
      {info && <Notice tone="ok">{info}</Notice>}

      <EventForm
        title="Nouvel événement"
        initial={EMPTY}
        rewards={rewards}
        submitLabel="Créer l'événement"
        pending={pending}
        onSubmit={(v, reset) => submit(null, v, "Événement créé.", reset)}
      />

      {events.length === 0 ? (
        <p className="text-[13px] text-[#B9ABCF]">Aucun événement pour l’instant.</p>
      ) : (
        events.map((e) => (
          <EventCard
            key={e.id}
            event={e}
            rewards={rewards}
            pending={pending}
            onSave={(v, done) => submit(e.id, v, "Événement enregistré.", done)}
            onToggle={() =>
              run(
                () => setSiteEventEnabled(e.id, !e.enabled),
                e.enabled ? "Événement mis en pause." : "Événement activé.",
              )
            }
            onDelete={() => run(() => deleteSiteEvent(e.id), "Événement supprimé.")}
          />
        ))
      )}
    </div>
  );
}

function EventForm({
  title,
  initial,
  rewards,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  title: string;
  initial: FormValues;
  rewards: RewardOption[];
  submitLabel: string;
  pending: boolean;
  onSubmit: (v: FormValues, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const [v, setV] = useState(initial);
  const decor = DECOR_KINDS.find((d) => d.key === v.decor);
  return (
    <Panel legend={title}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom (visible dans l'admin)">
          <TextInput
            value={v.name}
            onChange={(e) => setV({ ...v, name: e.target.value })}
            maxLength={60}
            placeholder="Halloween 2027"
          />
        </Field>
        <Field label="Décoration du site" hint={decor?.hint}>
          <Select value={v.decor} onChange={(e) => setV({ ...v, decor: e.target.value })}>
            {DECOR_KINDS.map((d) => (
              <option key={d.key} value={d.key}>
                {d.icon} {d.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Début">
          <TextInput type="date" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} />
        </Field>
        <Field label="Fin de la déco (incluse)">
          <TextInput type="date" value={v.end} onChange={(e) => setV({ ...v, end: e.target.value })} />
        </Field>
        <Field label="Badge à gagner" hint="Donné pour une contribution validée pendant la période.">
          <Select value={v.reward} onChange={(e) => setV({ ...v, reward: e.target.value })}>
            <option value="">Aucun</option>
            {rewards.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Dernier jour pour gagner le badge (optionnel)" hint="Vide : jusqu'à la fin de la déco.">
          <TextInput
            type="date"
            value={v.earnEnd}
            onChange={(e) => setV({ ...v, earnEnd: e.target.value })}
            disabled={!v.reward}
          />
        </Field>
        <Field label="Texte du bandeau (optionnel)" hint="Affiché sous le menu. Vide : pas de bandeau." className="sm:col-span-2">
          <TextInput
            value={v.bannerText}
            onChange={(e) => setV({ ...v, bannerText: e.target.value })}
            maxLength={220}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-3">
        <label className="flex items-center gap-2 text-[13px] text-[#D6CBE6]">
          <input type="checkbox" checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} />
          Activé
        </label>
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

function EventCard({
  event: e,
  rewards,
  pending,
  onSave,
  onToggle,
  onDelete,
}: {
  event: EventRow;
  rewards: RewardOption[];
  pending: boolean;
  onSave: (v: FormValues, done: () => void) => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const decor = DECOR_KINDS.find((d) => d.key === e.decor);
  const reward = rewards.find((r) => r.value === e.reward);
  const status = e.enabled ? STATUS[e.status] : { label: "En pause", cls: "bg-[#2A2038] text-[#B9ABCF]" };

  if (editing) {
    return (
      <EventForm
        title={`Modifier : ${e.name}`}
        initial={toForm(e)}
        rewards={rewards}
        submitLabel="Enregistrer"
        pending={pending}
        onSubmit={(v) => onSave(v, () => setEditing(false))}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <Panel
      legend={
        <span className="flex flex-wrap items-center gap-2 normal-case tracking-normal">
          <span className="text-[15px] text-[#F4EEFF]">
            {decor?.icon} {e.name}
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", status.cls)}>{status.label}</span>
        </span>
      }
      aside={
        <span className="flex flex-wrap gap-2">
          <Button onClick={() => setEditing(true)} disabled={pending}>
            Modifier
          </Button>
          <Button onClick={onToggle} disabled={pending}>
            {e.enabled ? "Mettre en pause" : "Activer"}
          </Button>
          {confirmDelete ? (
            <>
              <Button variant="danger" onClick={onDelete} disabled={pending}>
                Confirmer la suppression
              </Button>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Annuler
              </Button>
            </>
          ) : (
            <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={pending}>
              Supprimer
            </Button>
          )}
        </span>
      }
    >
      <dl className="m-0 grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-[auto_1fr]">
        <dt className="text-[#B9ABCF]">Période</dt>
        <dd className="m-0 text-[#F4EEFF]">
          du {formatDay(e.startsAt)} au {formatDay(e.endsAt, true)}
        </dd>
        <dt className="text-[#B9ABCF]">Décoration</dt>
        <dd className="m-0 text-[#F4EEFF]">{decor?.label ?? e.decor}</dd>
        <dt className="text-[#B9ABCF]">Badge</dt>
        <dd className="m-0 text-[#F4EEFF]">
          {reward ? (
            <>
              {reward.label}
              {e.earnUntil && <span className="text-[#B9ABCF]"> · jusqu&apos;au {formatDay(e.earnUntil, true)}</span>}
            </>
          ) : (
            "Aucun"
          )}
        </dd>
        <dt className="text-[#B9ABCF]">Bandeau</dt>
        <dd className="m-0 text-[#F4EEFF]">{e.bannerText || <span className="text-[#B9ABCF]">Aucun</span>}</dd>
      </dl>
    </Panel>
  );
}
