"use client";

import { useToast } from "@/app/_composents/toast/ToastProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GradePicker, GroupePicker, MissingHint, SearchPicker, SectionPicker, choicesOf, useGroupeChoices } from "@/app/_composents/proposal/GroupeChoices";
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
import type { Version } from "@/lib/db";
import { cn, splitDescription, updateDescription } from "@/lib/utils";
import { useUser } from "@clerk/nextjs";
import { Check } from "lucide-react";
import { CldUploadWidget } from "next-cloudinary";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const ROLES = [
  { label: "Civil", value: "civil" },
  { label: "Illégal", value: "illegal" },
];
const ETATS_VIE = [
  { label: "En vie", value: "EN_VIE" },
  { label: "Mort", value: "MORT" },
  { label: "Parti", value: "PARTI" },
  { label: "Disparu", value: "DISPARU" },
  { label: "En prison", value: "PRISON" },
];
const STEPS = ["Identité", "Histoire et sources", "Récapitulatif"];

const EMPTY = {
  nom: "",
  groupe: "",
  grade: "",
  groupeAutre: "",
  gradeAutre: "",
  section: "",
  noteMetier: "",
  noteAutre: "",
  versionMetier: "",
  versionAutre: "",
  role: "",
  etatVie: "",
  joueur: "",
  versionId: "",
  lienReddif: "",
  description: "",
  note: "",
};
type Form = typeof EMPTY;

const DRAFT_KEY = "proposal-draft:new";
const LABEL = "text-[11px] font-bold uppercase tracking-widest text-[#8087BA]";
const TEXTAREA =
  "min-h-20 w-full resize-y rounded-[10px] border border-[#23232E] bg-[#1E1E2A] px-3 py-2 text-[14px] text-[#ECECEE] outline-none focus:border-[#2D70E9]";

/** Liste des versions (vide = aucune). */
function VersionSelect({
  label,
  versions,
  value,
  onChange,
}: {
  label: string;
  versions: { id: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v ?? "")}>
      <SelectTrigger className="w-full" aria-label={label}>
        <SelectValue placeholder="Aucune" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {versions.map((v) => (
            <SelectItem key={v.id} value={v.id}>
              {v.id} — {v.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className={LABEL}>
        {label}
      </label>
      {children}
      {hint && <span className="text-[12px] text-[#9FA5AE]">{hint}</span>}
    </div>
  );
}

const labelOf = (list: { label: string; value: string }[], v: string) =>
  list.find((x) => x.value === v)?.label ?? v;


function readDraft(): { form: Form; imageUrl: string | null } {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as { form?: Form; imageUrl?: string | null };
      return { form: { ...EMPTY, ...saved.form }, imageUrl: saved.imageUrl ?? null };
    }
  } catch {
    /* brouillon illisible */
  }
  return { form: EMPTY, imageUrl: null };
}

/** Proposer un nouveau personnage : assistant en 3 étapes, brouillon gardé, aperçu en direct. */
export function CreateCharacterDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast();

  const [step, setStep] = useState(0);
  // Monté à l'ouverture seulement : on lit le brouillon une fois, côté client.
  const [initial] = useState(readDraft);
  const [form, setForm] = useState<Form>(initial.form);
  const [imageUrl, setImageUrl] = useState<string | null>(initial.imageUrl);
  const [loading, setLoading] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const choices = useGroupeChoices(true);
  const metiers = choicesOf(choices, "metier");
  const groupes = choicesOf(choices, "groupe");
  const [playerPseudos, setPlayerPseudos] = useState<string[]>([]);

  const set = (k: keyof Form, v: string) => setForm((p) => ({ ...p, [k]: v }));
  const parts = splitDescription(form.description);

  // Listes de suggestions : chacune se charge seule, une qui échoue n'empêche pas les autres.
  useEffect(() => {
    const get = (url: string) =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);
    Promise.all([get("/api/versions"), get("/api/players")]).then(
      ([v, p]) => {
        if (Array.isArray(v)) setVersions(v);
        if (Array.isArray(p))
          setPlayerPseudos(p.map((x: { pseudo: string }) => x.pseudo));
      },
    );
  }, []);

  // Brouillon : sauvegarde à chaque frappe.
  useEffect(() => {
    try {
      if (form.nom || form.description || form.note || imageUrl) {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ form, imageUrl, savedAt: Date.now() }));
      }
    } catch {
      /* stockage indisponible */
    }
  }, [form, imageUrl]);

  async function submit() {
    setLoading(true);
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom: form.nom,
          groupe: form.groupe,
          grade: form.grade,
          groupeAutre: form.groupeAutre,
          gradeAutre: form.gradeAutre,
          section: form.section,
          noteMetier: form.groupe ? form.noteMetier : "",
          noteAutre: form.groupeAutre ? form.noteAutre : "",
          versionMetier: form.groupe ? form.versionMetier || null : null,
          versionAutre: form.groupeAutre ? form.versionAutre || null : null,
          description: form.description,
          note: form.note,
          role: form.role || null,
          etatVie: form.etatVie || null,
          joueur: form.joueur || null,
          versionId: form.versionId || null,
          lienReddif: form.lienReddif || null,
          imageUrl,
        }),
      });
      if (!res.ok) throw new Error();
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* sans importance */
      }
      onClose();
      toast({
        tone: "success",
        title: "Proposition envoyée",
        text: "Un modérateur va la vérifier. Tu seras notifié du résultat.",
        action: { label: "Voir mes propositions", href: "/profil#propositions" },
      });
    } catch {
      toast({
        tone: "error",
        title: "Envoi impossible",
        text: "Ton brouillon est gardé, tu peux réessayer.",
      });
    } finally {
      setLoading(false);
    }
  }

  const canContinue = step === 0 ? form.nom.trim().length > 0 : true;

  const versionText = (id: string) => {
    const v = versions.find((x) => x.id === id);
    return v ? `${v.id} — ${v.label}` : id;
  };

  const recap: [string, string][] = [
    ["Nom", form.nom],
    ["Métier", form.groupe],
    ["Grade du métier", form.grade],
    ["Section(s)", form.section],
    ["Précision dans le métier", form.groupe ? form.noteMetier : ""],
    ["Version du métier", form.groupe ? versionText(form.versionMetier) : ""],
    ["Groupe", form.groupeAutre],
    ["Grade du groupe", form.gradeAutre],
    ["Précision dans le groupe", form.groupeAutre ? form.noteAutre : ""],
    ["Version du groupe", form.groupeAutre ? versionText(form.versionAutre) : ""],
    ["Rôle", labelOf(ROLES, form.role)],
    ["État de vie", labelOf(ETATS_VIE, form.etatVie)],
    ["Joueur", form.joueur],
    ["Version du perso", versionText(form.versionId)],
    ["Histoire", parts.histoire],
    ["Motif de l’incarcération", parts.prison],
    ["Cause de la mort", parts.mort],
    ["Lien de rediffusion", form.lienReddif],
    ["Note", form.note],
    ["Image", imageUrl ? "Image ajoutée" : ""],
  ];
  const filled = recap.filter(([, v]) => v.trim() !== "");

  return (
      <Dialog
        open
        onOpenChange={(o) => {
          if (!o) onClose();
        }}
      >
        <DialogContent className="max-h-[92vh] max-w-3xl gap-0 overflow-hidden border-border-mid bg-[#151316] p-0 sm:max-w-3xl">
          <DialogHeader className="px-6 pb-3 pt-5">
            <DialogTitle className="text-[18px] font-semibold">
              Proposer un nouveau personnage
            </DialogTitle>
          </DialogHeader>

          {/* Étapes */}
          <ol
            aria-label="Étapes"
            className="m-0 flex list-none items-center gap-2 border-b border-[#25262A] px-6 pb-4"
          >
            {STEPS.map((label, i) => (
              <li key={label} className="flex flex-1 items-center gap-2 last:flex-none">
                <span
                  aria-current={i === step ? "step" : undefined}
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                    i < step && "bg-[#14532d] text-[#7FF0B0]",
                    i === step && "bg-accent text-white",
                    i > step && "border border-[#3A3E47] text-[#9FA5AE]",
                  )}
                >
                  {i < step ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
                </span>
                <span
                  className={cn(
                    "hidden text-[13px] sm:inline",
                    i === step ? "font-semibold text-[#ECECEE]" : "text-[#9FA5AE]",
                  )}
                >
                  {label}
                </span>
                {i < STEPS.length - 1 && (
                  <span
                    className={cn(
                      "h-0.5 flex-1",
                      i < step ? "bg-[#14532d]" : "bg-[#2E3036]",
                    )}
                    aria-hidden
                  />
                )}
              </li>
            ))}
          </ol>

          <div className="grid max-h-[62vh] min-h-0 gap-0 overflow-y-auto md:grid-cols-[1fr_260px]">
            <div className="flex flex-col gap-4 p-6">
              {step === 0 && (
                <>
                  <Field label="Nom" htmlFor="cw-nom">
                    <Input
                      id="cw-nom"
                      autoFocus
                      value={form.nom}
                      onChange={(e) => set("nom", e.target.value)}
                      placeholder="Nom du personnage"
                    />
                  </Field>
                  <Field label="Métier : entreprise ou service public" htmlFor="cw-groupe">
                    <GroupePicker
                      id="cw-groupe"
                      choices={metiers}
                      value={form.groupe}
                      placeholder="Rechercher une entreprise ou un service public…"
                      onChange={(nom) =>
                        setForm((p) => ({ ...p, groupe: nom, grade: "", section: "", versionMetier: "" }))
                      }
                    />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Grade du métier (facultatif)">
                      <GradePicker
                        choices={metiers}
                        groupe={form.groupe}
                        value={form.grade}
                        onChange={(g) => set("grade", g)}
                      />
                    </Field>
                    <Field label="Section(s) (facultatif)">
                      <SectionPicker
                        choices={metiers}
                        groupe={form.groupe}
                        value={form.section}
                        onChange={(x) => set("section", x)}
                      />
                    </Field>
                  </div>
                  {form.groupe && (
                    <Field label="Version du métier (facultatif)">
                      <VersionSelect
                        label="Version du métier"
                        versions={versions}
                        value={form.versionMetier}
                        onChange={(v) => set("versionMetier", v)}
                      />
                    </Field>
                  )}
                  {form.groupe && (
                    <Field label="Précision dans le métier (facultatif)" htmlFor="cw-note-metier">
                      <Input
                        id="cw-note-metier"
                        maxLength={80}
                        value={form.noteMetier}
                        onChange={(e) => set("noteMetier", e.target.value)}
                        placeholder="Ex. par intérim, responsable des urgences…"
                      />
                    </Field>
                  )}
                  <Field label="Groupe : gang, orga, association… (facultatif)" htmlFor="cw-groupe-autre">
                    <GroupePicker
                      id="cw-groupe-autre"
                      choices={groupes}
                      value={form.groupeAutre}
                      placeholder="Rechercher un groupe…"
                      onChange={(nom) =>
                        setForm((p) => ({ ...p, groupeAutre: nom, gradeAutre: "", versionAutre: "" }))
                      }
                    />
                  </Field>
                  {form.groupeAutre && (
                    <Field label="Grade du groupe (facultatif)">
                      <GradePicker
                        choices={groupes}
                        groupe={form.groupeAutre}
                        value={form.gradeAutre}
                        onChange={(g) => set("gradeAutre", g)}
                      />
                    </Field>
                  )}
                  {form.groupeAutre && (
                    <Field label="Version du groupe (facultatif)">
                      <VersionSelect
                        label="Version du groupe"
                        versions={versions}
                        value={form.versionAutre}
                        onChange={(v) => set("versionAutre", v)}
                      />
                    </Field>
                  )}
                  {form.groupeAutre && (
                    <Field label="Précision dans le groupe (facultatif)" htmlFor="cw-note-autre">
                      <Input
                        id="cw-note-autre"
                        maxLength={80}
                        value={form.noteAutre}
                        onChange={(e) => set("noteAutre", e.target.value)}
                        placeholder="Ex. bras droit, en période d’essai…"
                      />
                    </Field>
                  )}
                  <MissingHint />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Rôle">
                      <Select value={form.role} onValueChange={(v) => set("role", v ?? "")}>
                        <SelectTrigger className="w-full" aria-label="Rôle">
                          <SelectValue placeholder="Rôle" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {ROLES.map((r) => (
                              <SelectItem key={r.value} value={r.value}>
                                {r.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="État de vie">
                      <Select value={form.etatVie} onValueChange={(v) => set("etatVie", v ?? "")}>
                        <SelectTrigger className="w-full" aria-label="État de vie">
                          <SelectValue placeholder="État" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {ETATS_VIE.map((e) => (
                              <SelectItem key={e.value} value={e.value}>
                                {e.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Joueur" htmlFor="cw-joueur">
                      <SearchPicker
                        id="cw-joueur"
                        items={playerPseudos}
                        value={form.joueur}
                        onChange={(x) => set("joueur", x)}
                        placeholder="Rechercher un joueur…"
                      />
                    </Field>
                    <Field label="Version du perso">
                      <VersionSelect
                        label="Version du perso"
                        versions={versions}
                        value={form.versionId}
                        onChange={(v) => set("versionId", v)}
                      />
                    </Field>
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <p className="m-0 text-[13px] text-[#9FA5AE]">
                    Rien n’est obligatoire ici. En cas de doute, un modérateur te posera la
                    question.
                  </p>
                  <Field label="Histoire" htmlFor="cw-histoire">
                    <textarea
                      id="cw-histoire"
                      className={TEXTAREA}
                      value={parts.histoire}
                      onChange={(e) =>
                        set("description", updateDescription(form.description, { histoire: e.target.value }))
                      }
                      placeholder="Description du personnage"
                    />
                  </Field>
                  {(form.etatVie === "PRISON" || parts.prison) && (
                    <Field label="Motif de l’incarcération" htmlFor="cw-prison">
                      <textarea
                        id="cw-prison"
                        className={TEXTAREA}
                        value={parts.prison}
                        onChange={(e) =>
                          set("description", updateDescription(form.description, { prison: e.target.value }))
                        }
                        placeholder="Pourquoi le personnage est-il en prison ?"
                      />
                    </Field>
                  )}
                  {(form.etatVie === "MORT" || parts.mort) && (
                    <Field label="Cause de la mort" htmlFor="cw-mort">
                      <textarea
                        id="cw-mort"
                        className={TEXTAREA}
                        value={parts.mort}
                        onChange={(e) =>
                          set("description", updateDescription(form.description, { mort: e.target.value }))
                        }
                        placeholder="Comment le personnage est-il mort ?"
                      />
                    </Field>
                  )}
                  <Field label="Lien de rediffusion (facultatif)" htmlFor="cw-lien">
                    <Input
                      id="cw-lien"
                      value={form.lienReddif}
                      onChange={(e) => set("lienReddif", e.target.value)}
                      placeholder="https://youtube.com/…"
                    />
                  </Field>
                  <Field label="Note pour les modérateurs (facultatif)" htmlFor="cw-note">
                    <textarea
                      id="cw-note"
                      className={TEXTAREA}
                      value={form.note}
                      onChange={(e) => set("note", e.target.value)}
                      placeholder="Relations, localisation, précisions…"
                    />
                  </Field>
                  <Field label="Image (facultatif)" hint="Elle sera vérifiée par un modérateur avant d’être publiée.">
                    <div className="flex items-center gap-3">
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cloudinaryUrl(imageUrl, "w_112,h_112,c_fill,g_face")}
                          alt="Aperçu"
                          className="h-14 w-14 rounded-md border border-[#25262A] object-cover"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-md border border-dashed border-[#3A3E47] bg-[#18181C]" />
                      )}
                      <CldUploadWidget
                        uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!}
                        options={{ folder: CLOUDINARY_FOLDER }}
                        onSuccess={(result) => {
                          const info = result?.info;
                          const id =
                            typeof info === "object" && info && "public_id" in info
                              ? String(info.public_id)
                              : "";
                          if (id) setImageUrl(id);
                        }}
                      >
                        {({ open: openWidget }) => (
                          <button
                            type="button"
                            onClick={() => openWidget()}
                            className="rounded-md border border-[#3A3E47] px-3 py-1.5 text-[13px] font-bold text-[#ECECEE] hover:border-[#6E7380]"
                          >
                            {imageUrl ? "Changer l’image" : "Choisir une image"}
                          </button>
                        )}
                      </CldUploadWidget>
                      {imageUrl && (
                        <button
                          type="button"
                          onClick={() => setImageUrl(null)}
                          className="text-[13px] text-[#9FA5AE] underline"
                        >
                          Retirer
                        </button>
                      )}
                    </div>
                  </Field>
                </>
              )}

              {step === 2 && (
                <div className="flex flex-col gap-3">
                  <p className="m-0 text-[13px] text-[#9FA5AE]">
                    Relis ta proposition. Elle sera vérifiée par un modérateur avant d’être publiée.
                  </p>
                  <dl className="m-0 overflow-hidden rounded-[10px] border border-[#23262D]">
                    {filled.map(([label, value]) => (
                      <div
                        key={label}
                        className="grid grid-cols-[150px_1fr] gap-3 border-t border-[#23262D] px-3 py-2 first:border-t-0"
                      >
                        <dt className="text-[13px] font-semibold text-[#C4C7CF]">{label}</dt>
                        <dd className="m-0 whitespace-pre-line break-words text-[13px] text-[#7FF0B0]">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>

            {/* Aperçu en direct */}
            <aside
              aria-label="Aperçu"
              className="hidden flex-col gap-3 border-l border-[#25262A] bg-[#121316] p-5 md:flex"
            >
              <span className={LABEL}>Aperçu de la fiche</span>
              <div className="flex flex-col gap-3 rounded-[12px] border border-[#2E3036] bg-[#121418] p-4">
                <div className="flex items-center gap-3">
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cloudinaryUrl(imageUrl, "w_104,h_104,c_fill,g_face")}
                      alt=""
                      className="h-13 w-13 rounded-[10px] object-cover"
                    />
                  ) : (
                    <div className="h-13 w-13 rounded-[10px] bg-[#23262D]" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-semibold text-[#ECECEE]">
                      {form.nom || "Nom du personnage"}
                    </div>
                    <div className="truncate text-[13px] text-[#9FA5AE]">
                      {[labelOf(ROLES, form.role), form.joueur && `joué par ${form.joueur}`]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </div>
                  </div>
                </div>
                {[
                  ["Métier", form.groupe],
                  ["Grade du métier", form.grade],
                  ["Section", form.section],
                  ["Version du métier", form.groupe ? form.versionMetier : ""],
                  ["Groupe", form.groupeAutre],
                  ["Grade du groupe", form.gradeAutre],
                  ["Version du groupe", form.groupeAutre ? form.versionAutre : ""],
                  ["État", labelOf(ETATS_VIE, form.etatVie)],
                  ["Version", form.versionId],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 border-t border-[#23262D] pt-2 text-[13px]">
                      <span className="text-[#9FA5AE]">{k}</span>
                      <span className="text-right font-semibold text-[#ECECEE]">{v}</span>
                    </div>
                  ))}
              </div>
              <span className="text-[12px] text-[#9FA5AE]">
                Ton brouillon est gardé automatiquement sur cet appareil.
              </span>
            </aside>
          </div>

          <DialogFooter className="flex-row items-center justify-between border-t border-[#25262A] px-6 py-4 sm:justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => (step === 0 ? onClose() : setStep(step - 1))}
              className="cursor-pointer border-border-mid text-text-secondary"
            >
              {step === 0 ? "Annuler" : "Retour"}
            </Button>
            {step < STEPS.length - 1 ? (
              <Button
                size="sm"
                disabled={!canContinue}
                onClick={() => setStep(step + 1)}
                className="cursor-pointer border-0 bg-accent text-white hover:bg-accent-hover"
              >
                Continuer
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={submit}
                disabled={loading || !form.nom.trim()}
                className="cursor-pointer border-0 bg-accent text-white hover:bg-accent-hover"
              >
                {loading ? "Envoi…" : "Envoyer la proposition"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
  );
}

interface Props {
  /** Trigger personnalisé (ex. lien inline) ; par défaut, le bouton habituel. */
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  triggerLabel?: string;
  triggerClassName?: string;
}

/** Bouton « Proposer un personnage » : vérifie la connexion puis ouvre l'assistant. */
export function CreateCharacterWizard({ renderTrigger, triggerLabel, triggerClassName }: Props) {
  const { isSignedIn } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  function handleClick() {
    if (!isSignedIn) {
      router.push(`/sign-in?redirect_url=${pathname}`);
      return;
    }
    setOpen(true);
  }

  return (
    <>
      {renderTrigger ? (
        renderTrigger(handleClick)
      ) : (
        <button type="button" onClick={handleClick} className={triggerClassName}>
          {triggerLabel ?? "Proposer un personnage"}
        </button>
      )}
      {open && <CreateCharacterDialog onClose={() => setOpen(false)} />}
    </>
  );
}
