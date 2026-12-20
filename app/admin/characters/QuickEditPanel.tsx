"use client";

import ImageUpload from "@/app/_composents/admin/ImageUpload";
import SearchSelect from "@/app/_composents/admin/SearchSelect";
import { MentionTextarea } from "@/app/_composents/MentionTextarea";
import { Button, ButtonLink, ETAT_LABELS, Field, Notice, Select, TextInput } from "@/app/_composents/admin/ui";
import {
  getQuickCharacterDetails,
  quickUpdateCharacter,
  type QuickCharacterDetails,
  type QuickMembership,
} from "@/lib/admin/actions/characters";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import type { Character } from "@/lib/db";
import { PARCOURS_TYPES, type GroupeType } from "@/lib/groupe-types";
import { splitDescription, updateDescription } from "@/lib/utils";
import type { EtatVie } from "@prisma/client";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";

const textareaCls =
  "w-full rounded-lg border bg-[#0B0C0F] px-3 py-2.5 text-[14px] leading-relaxed text-[#ECECEE]";

export type QuickRow = {
  id: string;
  nom: string;
  imageUrl: string | null;
  versions: { id: string; color: string }[];
  job: string | null;
  player: { id: string; pseudo: string } | null;
  etatVie: keyof typeof ETAT_LABELS;
  /** En vie mais absent de la version actuelle : affiché « Inactif·ve » sur le site. */
  inactif?: boolean;
};

/** Panneau latéral d'édition rapide d'un perso (nom, joueur, état, description, image) avec l'aperçu du parcours. */
export default function QuickEditPanel({
  row,
  players,
  fullHref,
  onClose,
}: {
  row: QuickRow;
  players: { id: string; pseudo: string }[];
  fullHref: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(row.nom);
  const [etat, setEtat] = useState<EtatVie>(row.etatVie);
  const [playerId, setPlayerId] = useState<string | null>(row.player?.id ?? null);
  const [imageUrl, setImageUrl] = useState<string | null>(row.imageUrl);
  const [details, setDetails] = useState<QuickCharacterDetails | null>(null);
  const [description, setDescription] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Description et parcours ne sont pas dans la liste : chargés à l'ouverture du panneau.
  useEffect(() => {
    let live = true;
    getQuickCharacterDetails(row.id).then((r) => {
      if (!live) return;
      if (!r.ok) return setError(r.error);
      setDetails(r.data);
      setDescription(r.data.description);
    });
    return () => {
      live = false;
    };
  }, [row.id]);

  const mentionChars = useMemo(
    () =>
      (details?.mentionChars ?? []).map((c) => ({
        id: c.id,
        nom: c.nom,
        player: c.pseudo ? { pseudo: c.pseudo } : null,
      })) as unknown as Character[],
    [details],
  );

  const parts = splitDescription(description ?? "");
  const setPart = (patch: Parameters<typeof updateDescription>[1]) =>
    setDescription((d) => updateDescription(d ?? "", patch));

  const dirty =
    nom !== row.nom ||
    etat !== row.etatVie ||
    playerId !== (row.player?.id ?? null) ||
    imageUrl !== row.imageUrl ||
    (details !== null && description !== details.description);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const save = () =>
    start(async () => {
      const r = await quickUpdateCharacter(row.id, {
        nom,
        etatVie: etat,
        playerId,
        // Description pas encore chargée : on renvoie celle de la base telle quelle.
        description: description ?? details?.description ?? null,
        imageUrl,
      });
      if (!r.ok) return setError(r.error);
      router.refresh();
      onClose();
    });

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/50" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-edit-title"
        className="fixed right-0 top-0 z-50 flex h-dvh w-[min(420px,100vw)] flex-col gap-4 overflow-y-auto border-l border-[#23262D] bg-[#121418] p-5"
      >
        <div className="flex items-center gap-3">
          {row.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cloudinaryUrl(row.imageUrl, "w_96,h_96,c_fill,g_face")}
              alt=""
              className="h-12 w-12 flex-none rounded-full object-cover"
            />
          ) : (
            <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-[#2B2E35] font-bold text-[#C4C7CF]">
              {initials(row.nom)}
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col">
            <h2 id="quick-edit-title" className="m-0 truncate text-[18px] font-bold">
              {row.nom}
            </h2>
            <span className="text-[12px] text-[#9AA0AA]">Édition rapide</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#A3A8B3] hover:text-[#ECECEE]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && <Notice tone="error">{error}</Notice>}

        <Field label="Nom complet">
          <TextInput value={nom} onChange={(e) => setNom(e.target.value)} />
        </Field>
        <div className="flex flex-col gap-1 text-[13px] font-semibold text-[#C4C7CF]">
          Joueur
          <SearchSelect
            label="Joueur"
            options={players.map((p) => ({ value: p.id, label: p.pseudo }))}
            value={playerId}
            onChange={setPlayerId}
            placeholder="Aucun joueur"
          />
        </div>
        <Field label="État">
          <Select value={etat} onChange={(e) => setEtat(e.target.value as EtatVie)}>
            {(Object.keys(ETAT_LABELS) as (keyof typeof ETAT_LABELS)[]).map((k) => (
              <option key={k} value={k}>
                {ETAT_LABELS[k]}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-1 text-[13px] font-semibold text-[#C4C7CF]">
          Image
          <ImageUpload
            label="image du perso"
            value={imageUrl}
            onChange={setImageUrl}
            hint="Recadrage auto sur le visage"
          />
        </div>

        <div className="flex flex-col gap-1 text-[13px] font-semibold text-[#C4C7CF]">
          Description
          {details ? (
            <MentionTextarea
              value={parts.histoire}
              onChange={(v) => setPart({ histoire: v })}
              characters={mentionChars}
              placeholder="Parcours, anecdotes… Tape @ pour lier un perso."
              className={`${textareaCls} min-h-32 border-[#3A3E47] font-normal`}
            />
          ) : (
            <span className="text-[12px] font-normal text-[#9AA0AA]">Chargement…</span>
          )}
        </div>
        {details && (etat === "PRISON" || parts.prison) && (
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-[#8AB4FF]">Motif de l&apos;incarcération</span>
            <MentionTextarea
              value={parts.prison}
              onChange={(v) => setPart({ prison: v })}
              characters={mentionChars}
              placeholder="Pourquoi le personnage est-il en prison ?"
              className={`${textareaCls} min-h-20 border-[#2A3A5E]`}
            />
          </div>
        )}
        {details && (etat === "MORT" || parts.mort) && (
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-[#FF8A8E]">Cause de la mort</span>
            <MentionTextarea
              value={parts.mort}
              onChange={(v) => setPart({ mort: v })}
              characters={mentionChars}
              placeholder="Comment le personnage est-il mort ?"
              className={`${textareaCls} min-h-20 border-[#5A2A2D]`}
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5 rounded-lg border border-[#23262D] bg-[#15171B] p-3 text-[13px]">
          <span className="font-semibold text-[#C4C7CF]">Versions</span>
          <span className="flex flex-wrap gap-1">
            {row.versions.length === 0 && <span className="text-[#6E7380]">—</span>}
            {row.versions.map((v) => (
              <VersionBadge key={v.id} v={v} />
            ))}
          </span>
          <MembershipList
            title="Groupes"
            loading={!details}
            rows={(details?.memberships ?? []).filter((m) => !isParcours(m))}
          />
          <MembershipList
            title="Métiers"
            loading={!details}
            rows={(details?.memberships ?? []).filter(isParcours)}
          />
          <span className="mt-1 text-[12px] text-[#9AA0AA]">
            Organisations, versions, relations et sons se modifient dans la fiche complète.
          </span>
        </div>

        <div className="mt-auto flex gap-2.5">
          <Button variant="primary" className="min-h-10 flex-1" disabled={!dirty || pending || !details} onClick={save}>
            {pending ? "Enregistrement…" : "Enregistrer"}
          </Button>
          <ButtonLink href={fullHref} className="min-h-10 flex-1">
            Fiche complète →
          </ButtonLink>
        </div>
      </aside>
    </>
  );
}

const isParcours = (m: QuickMembership) => PARCOURS_TYPES.includes(m.type as GroupeType);

function VersionBadge({ v }: { v: { id: string; color: string } }) {
  return (
    <span className="rounded px-1.5 py-px text-[11px] font-bold text-[#121212]" style={{ background: v.color }}>
      {v.id}
    </span>
  );
}

/** Parcours en lecture seule, du plus ancien au plus récent ; le dernier est l'actuel. */
function MembershipList({ title, rows, loading }: { title: string; rows: QuickMembership[]; loading: boolean }) {
  return (
    <>
      <span className="mt-1 font-semibold text-[#C4C7CF]">{title}</span>
      {loading ? (
        <span className="text-[#6E7380]">Chargement…</span>
      ) : rows.length === 0 ? (
        <span className="text-[#6E7380]">—</span>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-1 p-0">
          {rows.map((m, i) => {
            const current = i === rows.length - 1;
            return (
              <li key={m.id} className="flex items-center gap-2">
                {m.version ? <VersionBadge v={m.version} /> : <span className="w-[26px]" />}
                <span className={current ? "text-[#ECECEE]" : "text-[#9AA0AA]"}>
                  {m.grade ? `${m.grade} · ${m.groupe}` : m.groupe}
                </span>
                {current && <span className="text-[11px] font-semibold text-[#7FD49B]">actuel</span>}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
