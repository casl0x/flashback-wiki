"use client";

import {
  ADDITIVE,
  ETAT_LABEL,
  FIELD_LABEL,
  ROLE_LABEL,
  displayValue,
  useProposal,
  type FieldKey,
} from "@/app/_composents/proposal/ProposalProvider";
import { MissingHint, choicesOf, SearchPicker } from "@/app/_composents/proposal/GroupeChoices";
import ParcoursEditor from "@/app/_composents/proposal/ParcoursEditor";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cloudinaryUrl, CLOUDINARY_FOLDER } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";
import { Pencil, X } from "lucide-react";
import { CldUploadWidget } from "next-cloudinary";

const LABEL = "text-[11px] font-bold uppercase tracking-widest text-[#A598BC]";
const TEXTAREA =
  "min-h-24 w-full resize-y rounded-[10px] border border-[#2A2038] bg-[#2A2038] px-3 py-2 text-[14px] text-[#F4EEFF] outline-none focus:border-[#7C3AED]";

const HINTS: Partial<Record<FieldKey, string>> = {
  lienReddif: "https://youtube.com/…",
};

function FieldEditor({ k }: { k: FieldKey }) {
  const { values, setValue, options } = useProposal();
  const v = values[k];
  const id = `proposal-${k}`;

  if (k === "role" || k === "etatVie") {
    const list = k === "role" ? ROLE_LABEL : ETAT_LABEL;
    return (
      <Select value={v} onValueChange={(x) => setValue(k, x ?? "")}>
        <SelectTrigger className="w-full" aria-label={FIELD_LABEL[k]}>
          <SelectValue placeholder="Choisir…" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {Object.entries(list).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    );
  }

  if (k === "versionId") {
    return (
      <Select value={v} onValueChange={(x) => setValue(k, x ?? "")}>
        <SelectTrigger className="w-full" aria-label={FIELD_LABEL[k]}>
          <SelectValue placeholder="Aucune" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.versions.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                {x.id} — {x.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    );
  }

  if (k === "histoire" || k === "prison" || k === "mort") {
    return (
      <textarea
        id={id}
        aria-label={FIELD_LABEL[k]}
        className={TEXTAREA}
        value={v}
        onChange={(e) => setValue(k, e.target.value)}
      />
    );
  }

  if (k === "joueur") {
    return (
      <div className="flex flex-col gap-2">
        <SearchPicker
          id={id}
          items={options.joueurs}
          value={v}
          onChange={(x) => setValue("joueur", x)}
          placeholder="Rechercher un joueur…"
        />
        <MissingHint />
      </div>
    );
  }

  return (
    <Input
      id={id}
      aria-label={FIELD_LABEL[k]}
      value={v}
      onChange={(e) => setValue(k, e.target.value)}
      placeholder={HINTS[k]}
    />
  );
}

function FieldCard({ k, wide = false }: { k: FieldKey; wide?: boolean }) {
  const { initial, values, changed, openField, setOpenField, resetField } =
    useProposal();
  const open = openField === k;
  const isChanged = changed.includes(k);
  const before = initial.current[k] ?? initial.values[k];
  const additive = ADDITIVE.includes(k);
  const long = k === "histoire" || k === "prison" || k === "mort";

  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-[10px] border bg-[#1F172B] p-3",
        wide && "sm:col-span-2 lg:col-span-3",
        open || isChanged
          ? "border-[#7C3AED]"
          : "border-dashed border-[#4D3F63] hover:border-[#9486AB]",
      )}
    >
      <button
        type="button"
        onClick={() => setOpenField(open ? null : k)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 text-left"
      >
        <span className="flex min-w-0 flex-col gap-1">
          <span className={LABEL}>{FIELD_LABEL[k]}</span>
          {isChanged ? (
            <span className="flex flex-wrap items-center gap-x-2 text-[14px]">
              {before && !additive && (
                <span className="line-through text-[#FF9A9E]">
                  {long ? "ancienne version" : displayValue(k, before)}
                </span>
              )}
              <span className="font-semibold text-[#7FF0B0]">
                {long ? "modifié" : displayValue(k, values[k])}
              </span>
            </span>
          ) : (
            <span className="truncate text-[14px] font-semibold text-[#F4EEFF]">
              {additive
                ? before
                  ? `Actuellement : ${before}`
                  : "Aucun — clique pour en ajouter un"
                : long
                  ? before
                    ? before.slice(0, 80) + (before.length > 80 ? "…" : "")
                    : "—"
                  : displayValue(k, before)}
            </span>
          )}
        </span>
        <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B9ABCF]" aria-hidden />
      </button>

      {open && (
        <div className="flex flex-col gap-2">
          <FieldEditor k={k} />
          {additive && before && (
            <span className="text-[12px] text-[#B9ABCF]">
              Actuellement : {before}
            </span>
          )}
          {k === "versionId" && (
            <span className="text-[12px] text-[#B9ABCF]">
              Version où le perso apparaît ; elle s’ajoute à ses versions.
            </span>
          )}
          {k === "lienReddif" && (
            <span className="text-[12px] text-[#B9ABCF]">
              Le lien s’ajoute aux liens existants.
            </span>
          )}
          <div className="flex justify-end gap-2">
            {isChanged && (
              <button
                type="button"
                onClick={() => resetField(k)}
                className="text-[13px] text-[#B9ABCF] underline"
              >
                Annuler ce changement
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpenField(null)}
              className="rounded-md border border-[#4D3F63] px-3 py-1 text-[13px] font-bold text-[#F4EEFF] hover:border-[#9486AB]"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ImageCard() {
  const { imageUrl, setImageUrl, initial } = useProposal();
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[10px] border bg-[#1F172B] p-3",
        imageUrl ? "border-[#7C3AED]" : "border-dashed border-[#4D3F63]",
      )}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cloudinaryUrl(imageUrl, "w_112,h_112,c_fill,g_face")}
          alt="Aperçu de l’image proposée"
          className="h-12 w-12 rounded-md object-cover"
        />
      ) : (
        <div className="h-12 w-12 rounded-md border border-dashed border-[#4D3F63] bg-[#1F172B]" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={LABEL}>Image</span>
        <span className="text-[13px] text-[#B9ABCF]">
          {initial.values.nom ? "Vérifiée par la modération avant publication." : ""}
        </span>
      </div>
      <CldUploadWidget
        uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!}
        options={{ folder: CLOUDINARY_FOLDER }}
        onSuccess={(result) => {
          const info = result?.info;
          const publicId =
            typeof info === "object" && info && "public_id" in info
              ? String(info.public_id)
              : "";
          if (publicId) setImageUrl(publicId);
        }}
      >
        {({ open }) => (
          <button
            type="button"
            onClick={() => open()}
            className="rounded-md border border-[#4D3F63] px-3 py-1.5 text-[13px] font-bold text-[#F4EEFF] hover:border-[#9486AB]"
          >
            {imageUrl ? "Changer" : "Choisir"}
          </button>
        )}
      </CldUploadWidget>
      {imageUrl && (
        <button
          type="button"
          onClick={() => setImageUrl(null)}
          aria-label="Retirer l’image proposée"
          className="text-[#B9ABCF] hover:text-[#F4EEFF]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/** Parcours (métiers puis groupes) : passages de la fiche et passages proposés, chacun avec sa version. */
function ParcoursCard() {
  const { parcours, setParcours, options, values, reordered } = useProposal();
  const changed = reordered || parcours.some((d) => !d.existing && d.groupe.trim());
  const versions = options.versions.map((v) => ({ id: v.id, label: v.label, color: v.color }));
  return (
    <div
      className={cn(
        "grid gap-4 rounded-[10px] border bg-[#1F172B] p-3 lg:grid-cols-2",
        changed ? "border-[#7C3AED]" : "border-dashed border-[#4D3F63]",
      )}
    >
      {(["metier", "groupe"] as const).map((kind) => (
        <div key={kind} className="flex min-w-0 flex-col gap-2">
          <span className={LABEL}>
            {kind === "metier" ? "Parcours : métiers" : "Parcours : groupes"}
          </span>
          <span className="text-[12px] text-[#B9ABCF]">
            {kind === "metier"
              ? "Entreprises et services publics, par version ; le dernier est l’actuel."
              : "Gangs, orgas, associations…, par version ; le dernier est l’actuel."}
          </span>
          <ParcoursEditor
            kind={kind}
            choices={choicesOf(options.choices, kind)}
            versions={versions}
            value={parcours}
            onChange={setParcours}
            defaultVersion={values.versionId}
          />
        </div>
      ))}
    </div>
  );
}

/** Bandeau « mode proposition » + champs de la fiche, modifiables un par un. */
export default function ProposalPanel() {
  const { editing, stop, values, initial } = useProposal();
  if (!editing) return null;

  const showPrison =
    values.etatVie === "PRISON" || initial.values.prison.trim() !== "";
  const showMort =
    values.etatVie === "MORT" || initial.values.mort.trim() !== "";

  return (
    <section
      id="proposition"
      aria-label="Proposer une modification"
      className="flex scroll-mt-20 flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#7C3AED] bg-[#2B1A4D] px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-2 font-bold text-[#F4EEFF]">
            <Pencil className="h-4 w-4 text-[#CDB4FF]" aria-hidden />
            Mode proposition
          </span>
          <span className="text-[13px] text-[#E6DAFF]">
            Clique sur un champ pour proposer une valeur. Rien n’est publié avant
            validation.
          </span>
        </div>
        <button
          type="button"
          onClick={stop}
          className="rounded-md border border-[#7C3AED] px-3 py-1 text-[13px] font-bold text-[#F4EEFF] hover:bg-[#3A2268]"
        >
          Quitter
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <FieldCard k="nom" />
        <FieldCard k="role" />
        <FieldCard k="etatVie" />
        <FieldCard k="joueur" />
        <FieldCard k="versionId" />
        <FieldCard k="lienReddif" />
        <FieldCard k="histoire" wide />
        {showPrison && <FieldCard k="prison" wide />}
        {showMort && <FieldCard k="mort" wide />}
      </div>
      <ParcoursCard />
      <ImageCard />
    </section>
  );
}
