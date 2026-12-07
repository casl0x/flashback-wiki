"use client";

import SearchSelect from "@/app/_composents/admin/SearchSelect";
import { Button, ButtonLink, ETAT_LABELS, Field, Notice, Select, TextInput } from "@/app/_composents/admin/ui";
import { quickUpdateCharacter } from "@/lib/admin/actions/characters";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import type { EtatVie } from "@prisma/client";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

export type QuickRow = {
  id: string;
  nom: string;
  imageUrl: string | null;
  versions: { id: string; color: string }[];
  job: string | null;
  player: { id: string; pseudo: string } | null;
  etatVie: keyof typeof ETAT_LABELS;
};

/** Panneau latéral d'édition rapide d'un perso (nom, joueur, état). */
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
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const dirty = nom !== row.nom || etat !== row.etatVie || playerId !== (row.player?.id ?? null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const save = () =>
    start(async () => {
      const r = await quickUpdateCharacter(row.id, { nom, etatVie: etat, playerId });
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

        <div className="flex flex-col gap-1.5 rounded-lg border border-[#23262D] bg-[#15171B] p-3 text-[13px]">
          <span className="font-semibold text-[#C4C7CF]">Groupe / métier actuel</span>
          <span className="text-[#ECECEE]">{row.job ?? "—"}</span>
          <span className="mt-1 font-semibold text-[#C4C7CF]">Versions</span>
          <span className="flex flex-wrap gap-1">
            {row.versions.length === 0 && <span className="text-[#6E7380]">—</span>}
            {row.versions.map((v) => (
              <span
                key={v.id}
                className="rounded px-1.5 py-px text-[11px] font-bold text-[#121212]"
                style={{ background: v.color }}
              >
                {v.id}
              </span>
            ))}
          </span>
          <span className="mt-1 text-[12px] text-[#9AA0AA]">
            Organisations, versions, relations et sons se modifient dans la fiche complète.
          </span>
        </div>

        <div className="mt-auto flex gap-2.5">
          <Button variant="primary" className="min-h-10 flex-1" disabled={!dirty || pending} onClick={save}>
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
