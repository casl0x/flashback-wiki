"use client";
import { CreateCharacterWizard } from "@/app/_composents/user/CreateCharacterWizard";
import { PARCOURS_TYPES } from "@/lib/groupe-types";
import { useToast } from "@/app/_composents/toast/ToastProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cloudinaryUrl, CLOUDINARY_FOLDER } from "@/lib/cloudinary";
import { Character, Version } from "@/lib/db";
import { splitDescription, updateDescription } from "@/lib/utils";
import { useUser } from "@clerk/nextjs";
import { Pencil, Plus } from "lucide-react";
import { CldUploadWidget } from "next-cloudinary";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Mode = "create" | "edit";

interface SuggestButtonProps {
  mode: Mode;
  character?: Character; // requis en mode "edit"
  /** Trigger personnalisé (ex. lien inline dans un bandeau) ; par défaut, le bouton habituel. */
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  /** Variante sérialisable de renderTrigger, utilisable depuis un Server Component. */
  triggerLabel?: string;
  triggerClassName?: string;
}

const EMPTY_FORM = {
  nom: "",
  groupe: "",
  grade: "",
  section: "",
  role: "",
  etatVie: "",
  joueur: "",
  versionId: "",
  lienReddif: "",
  description: "",
  note: "",
};

const ROLES = [
  { label: "Civil", value: "civil" },
  { label: "Illégal", value: "illegal" },
];

const ETATS_VIE = [
  { label: "En vie", value: "EN_VIE" },
  { label: "Mort·e", value: "MORT" },
  { label: "Parti·e", value: "PARTI" },
  { label: "Disparu·e", value: "DISPARU" },
  { label: "En prison", value: "PRISON" },
];

/**
 * Création : l'assistant en 3 étapes. Modification : la fiche a son propre mode
 * proposition (ProposeEditButton), cette modale ne sert plus que de secours.
 */
export function SuggestButton(props: SuggestButtonProps) {
  if (props.mode === "create") {
    return (
      <CreateCharacterWizard
        renderTrigger={props.renderTrigger}
        triggerLabel={props.triggerLabel}
        triggerClassName={props.triggerClassName}
      />
    );
  }
  return <SuggestEditDialog {...props} />;
}

function SuggestEditDialog({
  mode,
  character,
  renderTrigger,
  triggerLabel,
  triggerClassName,
}: SuggestButtonProps) {
  const { isSignedIn } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();

  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const [groupeNames, setGroupeNames] = useState<string[]>([]);
  const [playerPseudos, setPlayerPseudos] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const [form, setForm] = useState(() =>
    mode === "edit" && character
      ? {
          nom: character.nom,
          // Groupes en ordre chronologique : le dernier est l'actuel.
          groupe: character.groupes?.at(-1)?.nom ?? "",
          grade: "",
          section: "",
          role: character.role ?? "",
          etatVie: character.etatVie ?? "",
          joueur: character.player?.pseudo ?? "",
          versionId: character.versionId ?? "",
          // Un lien proposé s'ajoute aux liens existants, il ne les
          // remplace pas — on ne préremplit donc pas avec la liste actuelle.
          lienReddif: "",
          description: character.description ?? "",
          note: "",
        }
      : EMPTY_FORM,
  );

  useEffect(() => {
    if (!open || versions.length || groupeNames.length || playerPseudos.length)
      return;
    Promise.all([
      fetch("/api/versions").then((r) => r.json()),
      fetch("/api/groupes").then((r) => r.json()),
      fetch("/api/players").then((r) => r.json()),
    ])
      .then(([v, g, p]) => {
        setVersions(v ?? []);
        // Seuls les entreprises et services publics figurent dans le parcours d'un perso.
        setGroupeNames(
          (g ?? [])
            .filter((x: { type: string }) =>
              (PARCOURS_TYPES as string[]).includes(x.type),
            )
            .map((x: { nom: string }) => x.nom),
        );
        setPlayerPseudos((p ?? []).map((x: { pseudo: string }) => x.pseudo));
      })
      .catch(console.error);
  }, [open, versions.length, groupeNames.length, playerPseudos.length]);

  function handleClick() {
    if (!isSignedIn) {
      router.push(`/sign-in?redirect_url=${pathname}`);
      return;
    }
    setOpen(true);
  }

  function handleOpenChange(o: boolean) {
    setOpen(o);
    if (!o) setSent(false);
  }

  async function submit() {
    setLoading(true);

    const endpoint = "/api/suggestions";
    const body = {
      ...(mode === "edit" ? { characterId: character?.id } : {}),
      nom: form.nom,
      groupe: form.groupe,
      grade: form.grade,
      section: form.section,
      description: form.description,
      note: form.note,
      role: form.role || null,
      etatVie: form.etatVie || null,
      joueur: form.joueur || null,
      versionId: form.versionId || null,
      lienReddif: form.lienReddif || null,
      imageUrl,
    };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      setSent(true);
      toast({
        tone: "success",
        title: "Proposition envoyée",
        text: "Un modérateur va la vérifier. Tu seras notifié du résultat.",
        action: {
          label: "Voir mes propositions",
          href: "/profil#propositions",
        },
      });
    } catch {
      toast({
        tone: "error",
        title: "Envoi impossible",
        action: { label: "Réessayer", onClick: submit },
      });
    } finally {
      setLoading(false);
    }
  }

  const isEdit = mode === "edit";

  const fields: {
    label: string;
    key: "nom" | "groupe" | "grade" | "section";
    placeholder: string;
    listId?: string;
  }[] = [
    {
      label: "Nom",
      key: "nom",
      placeholder: isEdit ? (character?.nom ?? "") : "Nom du personnage",
    },
    {
      label: "Entreprise / service public",
      key: "groupe",
      placeholder: isEdit
        ? (character?.groupes?.at(-1)?.nom ?? "—")
        : "Entreprise ou service public",
      listId: "suggest-groupes",
    },
    {
      label: "Grade (facultatif)",
      key: "grade",
      placeholder: "Ex. Lieutenant",
    },
    {
      label: "Section(s) (facultatif)",
      key: "section",
      placeholder: "Ex. K-9, PA (service public)",
    },
  ];

  return (
    <>
      {renderTrigger ? (
        renderTrigger(handleClick)
      ) : triggerLabel ? (
        <button type="button" onClick={handleClick} className={triggerClassName}>
          {triggerLabel}
        </button>
      ) : (
        <button
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 text-[11px] text-text-muted hover:text-text-secondary px-2.5 py-1 rounded-lg border border-border hover:border-border-mid transition-colors"
        >
          {isEdit ? (
            <>
              <Pencil className="w-3 h-3" />
              Proposer une modification
            </>
          ) : (
            <>
              <Plus className="w-3 h-3" />
              Proposer un personnage
            </>
          )}
        </button>
      )}

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="bg-card border-border-mid max-w-sm max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[14px]">
              {isEdit
                ? "Proposer une modification"
                : "Proposer un nouveau personnage"}
            </DialogTitle>
          </DialogHeader>

          {sent ? (
            <div className="py-6 text-center">
              <p className="text-[13px] text-text-secondary">
                Merci ! Ta proposition a bien été envoyée.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {fields.map(({ label, key, placeholder, listId }) => (
                <div key={key} className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase tracking-widest text-text-muted">
                    {label}
                  </label>
                  <Input
                    value={form[key]}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, [key]: e.target.value }))
                    }
                    placeholder={placeholder}
                    list={listId}
                  />
                  {listId === "suggest-groupes" && (
                    <datalist id="suggest-groupes">
                      {groupeNames.map((nom) => (
                        <option key={nom} value={nom} />
                      ))}
                    </datalist>
                  )}
                </div>
              ))}

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase tracking-widest text-text-muted">
                    Rôle
                  </label>
                  <Select
                    value={form.role}
                    onValueChange={(v) =>
                      setForm((p) => ({ ...p, role: v ?? "" }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Rôle" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Rôle</SelectLabel>
                        {ROLES.map((r) => (
                          <SelectItem key={r.value} value={r.value}>
                            {r.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase tracking-widest text-text-muted">
                    État de vie
                  </label>
                  <Select
                    value={form.etatVie}
                    onValueChange={(v) =>
                      setForm((p) => ({ ...p, etatVie: v ?? "" }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="État" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>État de vie</SelectLabel>
                        {ETATS_VIE.map((e) => (
                          <SelectItem key={e.value} value={e.value}>
                            {e.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase tracking-widest text-text-muted">
                  Joueur
                </label>
                <Input
                  value={form.joueur}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, joueur: e.target.value }))
                  }
                  placeholder={
                    isEdit
                      ? (character?.player?.pseudo ?? "—")
                      : "Pseudo du joueur"
                  }
                  list="suggest-joueurs"
                />
                <datalist id="suggest-joueurs">
                  {playerPseudos.map((pseudo) => (
                    <option key={pseudo} value={pseudo} />
                  ))}
                </datalist>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase tracking-widest text-text-muted">
                  Version
                </label>
                <Select
                  value={form.versionId}
                  onValueChange={(v) =>
                    setForm((p) => ({ ...p, versionId: v ?? "" }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Aucune" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Version</SelectLabel>
                      {versions.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.id} — {v.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase tracking-widest text-text-muted">
                  {isEdit ? "Ajouter un lien de rediffusion" : "Lien de rediffusion"}
                </label>
                <Input
                  value={form.lienReddif}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, lienReddif: e.target.value }))
                  }
                  placeholder="https://youtube.com/..."
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase tracking-widest text-text-muted">
                  Description
                </label>
                <textarea
                  className="h-16 resize-none rounded-md px-3 py-2 bg-input border border-border text-[13px]"
                  value={splitDescription(form.description).histoire}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      description: updateDescription(p.description, {
                        histoire: e.target.value,
                      }),
                    }))
                  }
                  placeholder={
                    isEdit
                      ? (splitDescription(character?.description).histoire ||
                        "—")
                      : "Description du personnage"
                  }
                />
              </div>

              {(form.etatVie === "PRISON" || splitDescription(form.description).prison) && (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase tracking-widest text-text-muted">
                    Motif de l’incarcération
                  </label>
                  <textarea
                    className="h-16 resize-none rounded-md px-3 py-2 bg-input border border-border text-[13px]"
                    value={splitDescription(form.description).prison}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        description: updateDescription(p.description, {
                          prison: e.target.value,
                        }),
                      }))
                    }
                    placeholder="Pourquoi le personnage est-il en prison ?"
                  />
                </div>
              )}

              {(form.etatVie === "MORT" || splitDescription(form.description).mort) && (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase tracking-widest text-text-muted">
                    Cause de la mort
                  </label>
                  <textarea
                    className="h-16 resize-none rounded-md px-3 py-2 bg-input border border-border text-[13px]"
                    value={splitDescription(form.description).mort}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        description: updateDescription(p.description, {
                          mort: e.target.value,
                        }),
                      }))
                    }
                    placeholder="Comment le personnage est-il mort ?"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase tracking-widest text-text-muted">
                  Note (relations, localisation, etc — optionnel)
                </label>
                <textarea
                  className="h-16 resize-none rounded-md px-3 py-2 bg-input border border-border text-[13px]"
                  value={form.note}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, note: e.target.value }))
                  }
                  placeholder="Relations, localisation, précisions…"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase tracking-widest text-text-muted">
                  Image du personnage (optionnel)
                </label>
                <div className="flex items-center gap-2">
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cloudinaryUrl(imageUrl, "w_112,h_112,c_fill,g_face")}
                      alt="aperçu"
                      className="h-14 w-14 rounded-md object-cover border border-border"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded-md border border-dashed border-border bg-elevated" />
                  )}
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
                    {({ open: openWidget }) => (
                      <button
                        type="button"
                        onClick={() => openWidget()}
                        className="text-[11px] border border-border-mid text-text-secondary px-3 py-1.5 rounded-md hover:bg-elevated transition-colors"
                      >
                        {imageUrl ? "Changer l'image" : "Choisir une image"}
                      </button>
                    )}
                  </CldUploadWidget>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl(null)}
                      className="text-[11px] text-text-muted hover:underline"
                    >
                      Retirer
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-text-muted">
                  Elle sera vérifiée par un modérateur avant d'être publiée.
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              className="border-border-mid text-text-secondary cursor-pointer"
            >
              {sent ? "Fermer" : "Annuler"}
            </Button>
            {!sent && (
              <Button
                size="sm"
                onClick={submit}
                disabled={loading}
                className="bg-accent hover:bg-accent-hover text-white border-0 cursor-pointer"
              >
                {loading ? "…" : "Envoyer"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
