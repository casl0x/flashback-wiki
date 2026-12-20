"use client";

import {
  ADDITIVE,
  FIELD_LABEL,
  displayValue,
  useProposal,
  type FieldKey,
} from "@/app/_composents/proposal/ProposalProvider";
import { toPassages } from "@/app/_composents/proposal/ParcoursEditor";
import { Button } from "@/components/ui/button";
import { passageText } from "@/lib/suggestion-kinds";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Pencil, X } from "lucide-react";

const plural = (n: number) => `${n} changement${n > 1 ? "s" : ""}`;

function ReviewDialog() {
  const {
    reviewOpen,
    setReviewOpen,
    changed,
    values,
    initial,
    imageUrl,
    note,
    setNote,
    submit,
    sending,
    parcours,
    reordered,
    count,
  } = useProposal();
  const passages = toPassages(parcours);
  // Ordre proposé, par côté, pour la relecture.
  const ordreText = (kind: "metier" | "groupe") =>
    parcours
      .filter((d) => d.kind === kind && (d.existing || d.groupe.trim()))
      .map((d) => [d.versionId, d.groupe].filter(Boolean).join(" "))
      .join(" → ");

  const text = (k: FieldKey, v: string) =>
    k === "histoire" || k === "prison" || k === "mort" ? v : displayValue(k, v);

  return (
    <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto border-border-mid bg-card">
        <DialogHeader>
          <DialogTitle className="text-[16px]">Relire avant d’envoyer</DialogTitle>
        </DialogHeader>

        <div className="overflow-hidden rounded-[10px] border border-[#23262D]">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-[#1A1C21] text-[11px] uppercase tracking-widest text-[#A3A8B3]">
                <th scope="col" className="w-28 px-3 py-2">Champ</th>
                <th scope="col" className="px-3 py-2">Avant</th>
                <th scope="col" className="px-3 py-2">Après</th>
              </tr>
            </thead>
            <tbody>
              {changed.map((k) => (
                <tr key={k} className="border-t border-[#23262D] align-top">
                  <th scope="row" className="px-3 py-2 font-semibold text-[#C4C7CF]">
                    {FIELD_LABEL[k]}
                  </th>
                  <td className="whitespace-pre-line bg-[#1E1214] px-3 py-2 text-[#FF9A9E] line-through">
                    {ADDITIVE.includes(k) ? "—" : text(k, initial.values[k])}
                  </td>
                  <td className="whitespace-pre-line bg-[#0F2218] px-3 py-2 text-[#7FF0B0]">
                    {text(k, values[k])}
                  </td>
                </tr>
              ))}
              {passages.map((p, i) => (
                <tr key={`p-${i}`} className="border-t border-[#23262D] align-top">
                  <th scope="row" className="px-3 py-2 font-semibold text-[#C4C7CF]">
                    {p.kind === "metier" ? "Parcours : métier" : "Parcours : groupe"}
                  </th>
                  <td className="px-3 py-2 text-[#9FA5AE]">—</td>
                  <td className="bg-[#0F2218] px-3 py-2 text-[#7FF0B0]">+ {passageText(p)}</td>
                </tr>
              ))}
              {reordered &&
                (["metier", "groupe"] as const)
                  .filter((kind) => ordreText(kind))
                  .map((kind) => (
                    <tr key={`o-${kind}`} className="border-t border-[#23262D] align-top">
                      <th scope="row" className="px-3 py-2 font-semibold text-[#C4C7CF]">
                        {kind === "metier" ? "Ordre des métiers" : "Ordre des groupes"}
                      </th>
                      <td className="px-3 py-2 text-[#9FA5AE]">—</td>
                      <td className="bg-[#0F2218] px-3 py-2 text-[#7FF0B0]">{ordreText(kind)}</td>
                    </tr>
                  ))}
              {imageUrl && (
                <tr className="border-t border-[#23262D]">
                  <th scope="row" className="px-3 py-2 font-semibold text-[#C4C7CF]">Image</th>
                  <td className="px-3 py-2 text-[#9FA5AE]">—</td>
                  <td className="bg-[#0F2218] px-3 py-2 text-[#7FF0B0]">Nouvelle image</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-[#C4C7CF]">
          Note pour les modérateurs (facultatif)
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Où l’as-tu vu, précisions… Rien d’obligatoire : on te posera la question en cas de doute."
            className="min-h-20 w-full resize-y rounded-[10px] border border-[#23232E] bg-[#1E1E2A] px-3 py-2 text-[14px] font-normal text-[#ECECEE] outline-none focus:border-[#2D70E9]"
          />
        </label>

        <DialogFooter>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReviewOpen(false)}
            className="cursor-pointer border-border-mid text-text-secondary"
          >
            Retour
          </Button>
          <Button
            size="sm"
            onClick={submit}
            disabled={sending}
            className="cursor-pointer border-0 bg-accent text-white hover:bg-accent-hover"
          >
            {sending ? "Envoi…" : `Envoyer ${plural(count)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Barre fixe « Ma proposition » : les changements prêts, à relire puis envoyer d'un coup. */
export default function ProposalBar() {
  const {
    editing,
    count,
    changed,
    imageUrl,
    resetField,
    setImageUrl,
    resetAll,
    stop,
    setReviewOpen,
    parcours,
    reordered,
    resetParcours,
  } = useProposal();
  if (!editing) return null;
  const passages = toPassages(parcours).length + (reordered ? 1 : 0);

  return (
    <>
      {/* Réserve la place de la barre pour ne rien cacher en bas de fiche. */}
      <div className="h-20" aria-hidden />
      <div
        role="region"
        aria-label="Ma proposition"
        className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#2D70E9] bg-[#101012] px-4 py-3 sm:px-10"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="flex items-center gap-2 font-bold text-[#ECECEE]">
            <Pencil className="h-4 w-4 text-[#8AB4FF]" aria-hidden />
            {count === 0 ? "Aucun changement pour l’instant" : `${plural(count)} prêt${count > 1 ? "s" : ""}`}
          </span>
          {changed.map((k) => (
            <span
              key={k}
              className="flex items-center gap-1.5 rounded-full border border-[#2E3036] bg-[#1A1C21] py-1 pl-3 pr-2 text-[13px] text-[#ECECEE]"
            >
              {FIELD_LABEL[k]}
              <button
                type="button"
                onClick={() => resetField(k)}
                aria-label={`Annuler le changement : ${FIELD_LABEL[k]}`}
                className="text-[#9FA5AE] hover:text-[#ECECEE]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
          {passages > 0 && (
            <span className="flex items-center gap-1.5 rounded-full border border-[#2E3036] bg-[#1A1C21] py-1 pl-3 pr-2 text-[13px] text-[#ECECEE]">
              Parcours{toPassages(parcours).length ? ` (${toPassages(parcours).length})` : " (ordre)"}
              <button
                type="button"
                onClick={resetParcours}
                aria-label="Annuler le changement : parcours"
                className="text-[#9FA5AE] hover:text-[#ECECEE]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )}
          {imageUrl && (
            <span className="flex items-center gap-1.5 rounded-full border border-[#2E3036] bg-[#1A1C21] py-1 pl-3 pr-2 text-[13px] text-[#ECECEE]">
              Image
              <button
                type="button"
                onClick={() => setImageUrl(null)}
                aria-label="Annuler le changement : image"
                className="text-[#9FA5AE] hover:text-[#ECECEE]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={count === 0 ? stop : resetAll}
            className="text-[13px] text-[#9FA5AE] underline hover:text-[#ECECEE]"
          >
            {count === 0 ? "Quitter" : "Tout annuler"}
          </button>
          <button
            type="button"
            disabled={count === 0}
            onClick={() => setReviewOpen(true)}
            className="min-h-10 rounded-lg bg-accent px-5 text-[14px] font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            Relire et envoyer
          </button>
        </div>
      </div>
      <ReviewDialog />
    </>
  );
}
