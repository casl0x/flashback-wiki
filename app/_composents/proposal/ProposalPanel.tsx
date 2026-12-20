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
import {
  GradePicker,
  GroupePicker,
  MissingHint,
  choicesOf,
  SearchPicker,
  SectionPicker,
} from "@/app/_composents/proposal/GroupeChoices";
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

const LABEL = "text-[11px] font-bold uppercase tracking-widest text-[#8087BA]";
const TEXTAREA =
  "min-h-24 w-full resize-y rounded-[10px] border border-[#23232E] bg-[#1E1E2A] px-3 py-2 text-[14px] text-[#ECECEE] outline-none focus:border-[#2D70E9]";

const HINTS: Partial<Record<FieldKey, string>> = {
  lienReddif: "https://youtube.com/…",
  noteMetier: "Ex. par intérim, responsable des urgences…",
  noteAutre: "Ex. bras droit, en période d’essai…",
};

/** Explication sous les champs de version du parcours. */
const VERSION_HELP: Partial<Record<FieldKey, string>> = {
  versionMetier:
    "Version pendant laquelle il avait ce métier (ex. SASP en V5). Une autre version ajoute un passage au parcours.",
  versionAutre:
    "Version pendant laquelle il était dans ce groupe. Une autre version ajoute un passage au parcours.",
  versionId: "Version où le perso apparaît ; elle s’ajoute à ses versions.",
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

  if (k === "versionId" || k === "versionMetier" || k === "versionAutre") {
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

  if (
    k === "groupe" ||
    k === "grade" ||
    k === "section" ||
    k === "groupeAutre" ||
    k === "gradeAutre"
  ) {
    const metier = k === "groupe" || k === "grade" || k === "section";
    const choices = choicesOf(options.choices, metier ? "metier" : "groupe");
    const groupeValue = metier ? values.groupe : values.groupeAutre;
    return (
      <div className="flex flex-col gap-2">
        {(k === "groupe" || k === "groupeAutre") && (
          <GroupePicker
            id={id}
            choices={choices}
            value={v}
            placeholder={metier ? "Rechercher une entreprise ou un service public…" : "Rechercher un groupe…"}
            onChange={(nom) => {
              setValue(k, nom);
              // Le grade et les sections dépendent du groupe choisi.
              // La version aussi : c'est un autre passage du parcours.
              if (metier) {
                setValue("grade", "");
                setValue("section", "");
                setValue("versionMetier", "");
              } else {
                setValue("gradeAutre", "");
                setValue("versionAutre", "");
              }
            }}
          />
        )}
        {(k === "grade" || k === "gradeAutre") && (
          <GradePicker
            choices={choices}
            groupe={groupeValue}
            value={v}
            onChange={(g) => setValue(k, g)}
          />
        )}
        {k === "section" && (
          <SectionPicker
            choices={choices}
            groupe={groupeValue}
            value={v}
            onChange={(x) => setValue("section", x)}
          />
        )}
        <MissingHint />
      </div>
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
      maxLength={k === "noteMetier" || k === "noteAutre" ? 80 : undefined}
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
        "flex flex-col gap-2 rounded-[10px] border bg-[#15171B] p-3",
        wide && "sm:col-span-2 lg:col-span-3",
        open || isChanged
          ? "border-[#2D70E9]"
          : "border-dashed border-[#3A3E47] hover:border-[#6E7380]",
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
            <span className="truncate text-[14px] font-semibold text-[#ECECEE]">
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
        <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9FA5AE]" aria-hidden />
      </button>

      {open && (
        <div className="flex flex-col gap-2">
          <FieldEditor k={k} />
          {additive && before && (
            <span className="text-[12px] text-[#9FA5AE]">
              Actuellement : {before}
            </span>
          )}
          {VERSION_HELP[k] && (
            <span className="text-[12px] text-[#9FA5AE]">{VERSION_HELP[k]}</span>
          )}
          {k === "lienReddif" && (
            <span className="text-[12px] text-[#9FA5AE]">
              Le lien s’ajoute aux liens existants.
            </span>
          )}
          <div className="flex justify-end gap-2">
            {isChanged && (
              <button
                type="button"
                onClick={() => resetField(k)}
                className="text-[13px] text-[#9FA5AE] underline"
              >
                Annuler ce changement
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpenField(null)}
              className="rounded-md border border-[#3A3E47] px-3 py-1 text-[13px] font-bold text-[#ECECEE] hover:border-[#6E7380]"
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
        "flex items-center gap-3 rounded-[10px] border bg-[#15171B] p-3",
        imageUrl ? "border-[#2D70E9]" : "border-dashed border-[#3A3E47]",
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
        <div className="h-12 w-12 rounded-md border border-dashed border-[#3A3E47] bg-[#18181C]" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={LABEL}>Image</span>
        <span className="text-[13px] text-[#9FA5AE]">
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
            className="rounded-md border border-[#3A3E47] px-3 py-1.5 text-[13px] font-bold text-[#ECECEE] hover:border-[#6E7380]"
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
          className="text-[#9FA5AE] hover:text-[#ECECEE]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#2D70E9] bg-[#13213A] px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-2 font-bold text-[#ECECEE]">
            <Pencil className="h-4 w-4 text-[#8AB4FF]" aria-hidden />
            Mode proposition
          </span>
          <span className="text-[13px] text-[#C4D6FF]">
            Clique sur un champ pour proposer une valeur. Rien n’est publié avant
            validation.
          </span>
        </div>
        <button
          type="button"
          onClick={stop}
          className="rounded-md border border-[#2D70E9] px-3 py-1 text-[13px] font-bold text-[#ECECEE] hover:bg-[#1A2F57]"
        >
          Quitter
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <FieldCard k="nom" />
        <FieldCard k="role" />
        <FieldCard k="etatVie" />
        <FieldCard k="groupe" />
        <FieldCard k="grade" />
        <FieldCard k="section" />
        {values.groupe.trim() && <FieldCard k="versionMetier" />}
        <FieldCard k="noteMetier" />
        <FieldCard k="joueur" />
        <FieldCard k="groupeAutre" />
        <FieldCard k="gradeAutre" />
        {values.groupeAutre.trim() && <FieldCard k="versionAutre" />}
        <FieldCard k="noteAutre" />
        <FieldCard k="versionId" />
        <FieldCard k="lienReddif" />
        <FieldCard k="histoire" wide />
        {showPrison && <FieldCard k="prison" wide />}
        {showMort && <FieldCard k="mort" wide />}
      </div>
      <ImageCard />
    </section>
  );
}
