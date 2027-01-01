"use client";

import {
  Button,
  ETAT_COLORS,
  ETAT_LABELS,
  Notice,
  Select,
} from "@/app/_composents/admin/ui";
import { bulkSetEtat, bulkSetVersion } from "@/lib/admin/actions/characters";
import type { EtatVie } from "@prisma/client";
import QuickEditPanel, { type QuickRow } from "./QuickEditPanel";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

type Row = QuickRow;

export default function CharactersTable({
  rows,
  versions,
  players,
}: {
  rows: Row[];
  versions: { id: string; label: string }[];
  players: { id: string; pseudo: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editHref = (id: string) => {
    const qs = searchParams.toString();
    const back = qs ? `/admin/characters?${qs}` : "/admin/characters";
    return `/admin/characters/${id}?back=${encodeURIComponent(back)}`;
  };
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [version, setVersion] = useState(versions[0]?.id ?? "");
  const [etat, setEtat] = useState<EtatVie>("EN_VIE");
  const [quickId, setQuickId] = useState<string | null>(null);
  const quickRow = rows.find((r) => r.id === quickId) ?? null;
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(
    null,
  );

  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulk = (mode: "add" | "remove") =>
    start(async () => {
      const r = await bulkSetVersion([...selected], version, mode);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      setMsg({ tone: "ok", text: `${r.data.count} fiche(s) mise(s) à jour.` });
      setSelected(new Set());
      router.refresh();
    });

  const bulkEtat = () =>
    start(async () => {
      const r = await bulkSetEtat([...selected], etat);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      setMsg({ tone: "ok", text: `${r.data.count} fiche(s) mise(s) à jour.` });
      setSelected(new Set());
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3">
      {quickRow && (
        <QuickEditPanel
          key={quickRow.id}
          row={quickRow}
          players={players}
          fullHref={editHref(quickRow.id)}
          onClose={() => setQuickId(null)}
        />
      )}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-[#4A2E80] bg-[#2B1A4D] px-3.5 py-2.5">
          <span className="font-semibold">{selected.size} sélectionné(s)</span>
          <span className="text-soft">Version :</span>
          <Select
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            aria-label="Version"
            className="w-auto"
          >
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
          <Button disabled={pending} onClick={() => bulk("add")}>
            Ajouter
          </Button>
          <Button disabled={pending} onClick={() => bulk("remove")}>
            Retirer
          </Button>
          <span className="ml-2 text-soft">État :</span>
          <Select
            value={etat}
            onChange={(e) => setEtat(e.target.value as EtatVie)}
            aria-label="État"
            className="w-auto"
          >
            {(Object.keys(ETAT_LABELS) as (keyof typeof ETAT_LABELS)[]).map((k) => (
              <option key={k} value={k}>
                {ETAT_LABELS[k]}
              </option>
            ))}
          </Select>
          <Button disabled={pending} onClick={bulkEtat}>
            Appliquer
          </Button>
          <Button variant="ghost" onClick={() => setSelected(new Set())}>
            Annuler
          </Button>
        </div>
      )}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      <div className="relative overflow-x-auto rounded-md border border-line">
        <table className="w-full min-w-190 border-collapse text-left text-[14px]">
          <thead>
            <tr className="bg-[#251C33] text-[14px] text-soft">
              <th className="w-10 px-3 py-2.5">
                <input
                  type="checkbox"
                  aria-label="Tout sélectionner"
                  checked={allOn}
                  onChange={() =>
                    setSelected(
                      allOn ? new Set() : new Set(rows.map((r) => r.id)),
                    )
                  }
                  className="h-4 w-4 accent-violet"
                />
              </th>
              <th scope="col" className="px-3 py-2.5">
                Nom
              </th>
              <th scope="col" className="px-3 py-2.5">
                Versions
              </th>
              <th scope="col" className="px-3 py-2.5">
                Groupe / métier
              </th>
              <th scope="col" className="px-3 py-2.5">
                Joueur
              </th>
              <th scope="col" className="px-3 py-2.5">
                État
              </th>
              <th scope="col" className="px-3 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="bg-panel px-3 py-8 text-center text-soft"
                >
                  Aucune fiche.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr
                key={r.id}
                className="border-t border-line bg-panel hover:bg-[#251C33]"
              >
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label={`Sélectionner ${r.nom}`}
                    checked={selected.has(r.id)}
                    onChange={() => toggle(r.id)}
                    className="h-4 w-4 accent-violet"
                  />
                </td>
                <td className="px-3 py-2">
                  <Link
                    href={editHref(r.id)}
                    className="flex items-center gap-2.5 font-semibold text-foreground underline-offset-4 hover:underline focus-visible:underline hover:text-foreground"
                  >
                    {r.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cloudinaryUrl(
                          r.imageUrl,
                          "w_64,h_64,c_fill,g_face",
                        )}
                        alt=""
                        className="h-8 w-8 flex-none rounded-full object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden
                        className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#332845] text-[14px] font-bold text-[#D6CBE6]"
                      >
                        {initials(r.nom)}
                      </span>
                    )}
                    {r.nom}
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <span className="flex flex-wrap gap-1">
                    {r.versions.length === 0 && (
                      <span className="text-[#9486AB]">—</span>
                    )}
                    {r.versions.map((v) => (
                      <span
                        key={v.id}
                        className="rounded px-1.5 py-px text-[14px] font-bold text-ink"
                        style={{ background: v.color }}
                      >
                        {v.id}
                      </span>
                    ))}
                  </span>
                </td>
                <td className="px-3 py-2 text-[#D6CBE6]">
                  {r.job ?? <span className="text-[#9486AB]">—</span>}
                </td>
                <td className="px-3 py-2">
                  {r.player ? (
                    <Link
                      href={`/admin/players/${r.player.id}`}
                      className="text-[#D6CBE6] underline-offset-4 hover:underline focus-visible:underline hover:text-foreground"
                    >
                      {r.player.pseudo}
                    </Link>
                  ) : (
                    <span className="text-[#9486AB]">—</span>
                  )}
                </td>
                <td
                  className="px-3 py-2 font-semibold"
                  style={{ color: ETAT_COLORS[r.etatVie] }}
                >
                  {ETAT_LABELS[r.etatVie]}
                </td>
                <td className="px-3 py-2 text-right">
                  <span className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setQuickId(r.id)}
                      className="inline-flex min-h-8 items-center rounded-md border border-[#4D3F63] px-2.5 text-[14px] text-foreground hover:bg-raise"
                    >
                      Édition rapide
                    </button>
                    <Link
                      href={editHref(r.id)}
                      className="inline-flex min-h-8 items-center rounded-md border border-[#4D3F63] px-2.5 text-[14px] text-foreground hover:bg-raise"
                    >
                      Fiche
                    </Link>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
