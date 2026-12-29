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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchPicker, useGroupeChoices } from "@/app/_composents/proposal/GroupeChoices";
import { cloudinaryUrl, CLOUDINARY_FOLDER } from "@/lib/cloudinary";
import { GROUPE_TYPES, GROUPE_TYPE_META, type GroupeType } from "@/lib/groupe-types";
import { detectSoundPlatform } from "@/lib/media-embed";
import { cn } from "@/lib/utils";
import { CldUploadWidget } from "next-cloudinary";
import { useEffect, useState } from "react";

const LABEL = "text-[11px] font-bold uppercase tracking-widest text-[#8087BA]";
const TEXTAREA =
  "min-h-20 w-full resize-y rounded-[10px] border border-[#23232E] bg-[#1E1E2A] px-3 py-2 text-[14px] text-[#ECECEE] outline-none focus:border-[#2D70E9]";
const PILL =
  "rounded-full border px-3.5 py-1.5 text-[13px] transition-colors";

export type PickedCharacter = { id: string; nom: string };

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

/** Fenêtre commune : titre, contenu, boutons Annuler / Envoyer. */
function Shell({
  title,
  onClose,
  onSubmit,
  canSubmit,
  sending,
  submitLabel = "Envoyer",
  children,
}: {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  canSubmit: boolean;
  sending: boolean;
  submitLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[92vh] max-w-md overflow-y-auto border-border-mid bg-[#151316]">
        <DialogHeader>
          <DialogTitle className="text-[18px] font-semibold">{title}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">{children}</div>
        <DialogFooter>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="cursor-pointer border-border-mid text-text-secondary"
          >
            Annuler
          </Button>
          <Button
            size="sm"
            onClick={onSubmit}
            disabled={!canSubmit || sending}
            className="cursor-pointer border-0 bg-accent text-white hover:bg-accent-hover"
          >
            {sending ? "Envoi…" : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Envoie une proposition ; en cas d'erreur, montre le message du serveur (ex. « existe déjà »). */
function useSend(onClose: () => void) {
  const toast = useToast();
  const [sending, setSending] = useState(false);
  async function send(body: Record<string, unknown>) {
    setSending(true);
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        toast({ tone: "error", title: "Envoi impossible", text: data?.error });
        return;
      }
      onClose();
      toast({
        tone: "success",
        title: "Proposition envoyée",
        text: "Un modérateur va la vérifier. Tu seras notifié du résultat.",
        action: { label: "Voir mes propositions", href: "/profil#propositions" },
      });
    } catch {
      toast({ tone: "error", title: "Envoi impossible", text: "Vérifie ta connexion et réessaie." });
    } finally {
      setSending(false);
    }
  }
  return { send, sending };
}

/** Choix d'un personnage par recherche (nom ou pseudo du joueur). */
function CharacterPicker({
  id,
  value,
  onChange,
  excludeIds = [],
  placeholder = "Rechercher un personnage…",
  locked = false,
}: {
  id: string;
  value: PickedCharacter | null;
  onChange: (c: PickedCharacter | null) => void;
  excludeIds?: string[];
  placeholder?: string;
  locked?: boolean;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; nom: string; joueur: string | null }[]>([]);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => {
      fetch(`/api/characters/search?q=${encodeURIComponent(q.trim())}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => setResults(Array.isArray(rows) ? rows : []))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  if (value) {
    return (
      <div className="flex h-10 items-center justify-between rounded-[10px] border border-[#2D70E9] bg-[#18181C] px-3 text-[14px]">
        <span className="truncate font-semibold">{value.nom}</span>
        {!locked && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setQ("");
              setResults([]);
            }}
            className="text-[13px] text-[#9FA5AE] underline"
          >
            Changer
          </button>
        )}
      </div>
    );
  }

  const shown = q.trim().length >= 2 ? results.filter((r) => !excludeIds.includes(r.id)) : [];
  return (
    <div className="flex flex-col gap-1">
      <Input
        id={id}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
      {q.trim().length >= 2 && (
        <ul className="m-0 flex max-h-44 list-none flex-col overflow-y-auto rounded-[10px] border border-[#2E3036] bg-[#18181C] p-1">
          {shown.length === 0 && (
            <li className="px-3 py-2 text-[13px] text-[#9FA5AE]">Aucun personnage trouvé.</li>
          )}
          {shown.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onChange({ id: r.id, nom: r.nom })}
                className="flex w-full items-baseline justify-between gap-2 rounded-md px-3 py-1.5 text-left text-[14px] hover:bg-[#1A2332]"
              >
                <span className="truncate font-semibold">{r.nom}</span>
                {r.joueur && <span className="shrink-0 text-[12px] text-[#9FA5AE]">{r.joueur}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─── Relation ────────────────────────────────────────────────────────────────

const RELATION_LABELS = [
  "Couple",
  "Mari",
  "Femme",
  "Ex",
  "Père",
  "Mère",
  "Frère",
  "Sœur",
  "Fils",
  "Fille",
  "Oncle",
  "Tante",
  "Neveu",
  "Nièce",
  "Cousin",
  "Cousine",
];
// Liens identiques dans les deux sens. Frère / Sœur / Cousin(e) : le genre de l'autre personne
// n'est pas connu, on laisse choisir.
const SYMMETRIC = ["Couple", "Ex"];
// Si B est le mari de A, alors A est la femme de B (et inversement).
const COUPLE_INVERSE: Record<string, string> = { Mari: "Femme", Femme: "Mari" };

/** Liste déroulante des liens : pas de saisie libre, ce qui manque se dit dans la note. */
function RelationSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Select
      value={value || null}
      items={RELATION_LABELS.map((l) => ({ value: l, label: l }))}
      onValueChange={(v) => onChange((v as string | null) ?? "")}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Choisir un lien…" />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {RELATION_LABELS.map((l) => (
          <SelectItem key={l} value={l}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function RelationDialog({
  onClose,
  character,
}: {
  onClose: () => void;
  /** Depuis une fiche : le personnage A est déjà choisi. */
  character?: PickedCharacter;
}) {
  const { send, sending } = useSend(onClose);
  const [a, setA] = useState<PickedCharacter | null>(character ?? null);
  const [b, setB] = useState<PickedCharacter | null>(null);
  const [label, setLabel] = useState("");
  const [inverse, setInverse] = useState("");
  const [note, setNote] = useState("");

  const ready = !!a && !!b && label.trim() !== "" && inverse.trim() !== "";
  // Liens symétriques : le sens inverse se remplit tout seul (modifiable).
  function pickLabel(v: string) {
    setLabel(v);
    if (SYMMETRIC.includes(v)) setInverse(v);
    else if (COUPLE_INVERSE[v]) setInverse(COUPLE_INVERSE[v]);
  }
  return (
    <Shell
      title="Proposer une relation"
      onClose={onClose}
      sending={sending}
      canSubmit={ready}
      onSubmit={() =>
        send({ kind: "relation", aId: a?.id, bId: b?.id, label, inverse, note })
      }
    >
      <Field label="Personnage A" htmlFor="rel-a">
        <CharacterPicker id="rel-a" value={a} onChange={setA} excludeIds={b ? [b.id] : []} locked={!!character} />
      </Field>
      <Field label="Personnage B" htmlFor="rel-b">
        <CharacterPicker id="rel-b" value={b} onChange={setB} excludeIds={a ? [a.id] : []} />
      </Field>
      {a && b && (
        <>
          <Field label={`${b.nom} est pour ${a.nom}…`} htmlFor="rel-label">
            <RelationSelect id="rel-label" value={label} onChange={pickLabel} />
          </Field>
          <Field label={`${a.nom} est pour ${b.nom}…`} htmlFor="rel-inv" hint="Les deux sens sont obligatoires. Ex. si B est le père de A, A est le fils de B. Le lien n’est pas dans la liste ? Dis-le dans la note pour la modération.">
            <RelationSelect id="rel-inv" value={inverse} onChange={setInverse} />
          </Field>
        </>
      )}
      {a && b && label.trim() && inverse.trim() && (
        <div className="rounded-[10px] bg-[#18181C] px-3.5 py-2.5 text-[14px]">
          <span className="text-[#9FA5AE]">Aperçu : </span>
          {b.nom} <span className="text-[#8AB4FF]">est {label.trim().toLowerCase()} de</span> {a.nom}
          <span className="text-[#6E7380]"> · </span>
          {a.nom} <span className="text-[#8AB4FF]">est {inverse.trim().toLowerCase()} de</span> {b.nom}
        </div>
      )}
      <Field label="Note (facultatif)" htmlFor="rel-note">
        <textarea
          id="rel-note"
          className={TEXTAREA}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Où l’as-tu vu, précisions… Rien d’obligatoire."
        />
      </Field>
    </Shell>
  );
}

// ─── Musique ─────────────────────────────────────────────────────────────────

const PLATFORM_LABEL: Record<string, string> = {
  spotify: "Spotify",
  youtube: "YouTube",
  soundcloud: "SoundCloud",
};

export function SoundDialog({
  onClose,
  character,
}: {
  onClose: () => void;
  character?: PickedCharacter;
}) {
  const { send, sending } = useSend(onClose);
  const [c, setC] = useState<PickedCharacter | null>(character ?? null);
  const [others, setOthers] = useState<PickedCharacter[]>([]);
  const [titre, setTitre] = useState("");
  const [artiste, setArtiste] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");

  const platform = url.trim() ? detectSoundPlatform(url.trim()) : null;
  const validUrl = /^https?:\/\/\S+$/i.test(url.trim());
  return (
    <Shell
      title="Proposer une musique"
      onClose={onClose}
      sending={sending}
      canSubmit={!!c && titre.trim() !== "" && validUrl}
      onSubmit={() => send({ kind: "sound", characterId: c?.id, otherIds: others.map((o) => o.id), titre, artiste, url, note })}
    >
      <Field label="Personnage principal" htmlFor="snd-c">
        <CharacterPicker
          id="snd-c"
          value={c}
          onChange={setC}
          excludeIds={others.map((o) => o.id)}
          locked={!!character}
        />
      </Field>
      <Field label="En feat (facultatif)" htmlFor="snd-others" hint="Les autres personnages présents sur le son.">
        {others.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {others.map((o) => (
              <li
                key={o.id}
                className="flex items-center gap-1 rounded-full border border-[#2D70E9] bg-[#18181C] py-1 pr-1 pl-3 text-[13px] font-semibold"
              >
                {o.nom}
                <button
                  type="button"
                  aria-label={`Retirer ${o.nom}`}
                  onClick={() => setOthers(others.filter((x) => x.id !== o.id))}
                  className="flex h-6 w-6 items-center justify-center text-[#9FA5AE] hover:text-white"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        {/* La clé vide la recherche après chaque ajout. */}
        <CharacterPicker
          key={others.length}
          id="snd-others"
          value={null}
          onChange={(o) => o && setOthers([...others, o])}
          excludeIds={[...(c ? [c.id] : []), ...others.map((o) => o.id)]}
          placeholder="Ajouter un personnage…"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Titre" htmlFor="snd-titre">
          <Input id="snd-titre" value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Nom du titre" />
        </Field>
        <Field label="Artiste (facultatif)" htmlFor="snd-artiste">
          <Input id="snd-artiste" value={artiste} onChange={(e) => setArtiste(e.target.value)} placeholder="Artiste" />
        </Field>
      </div>
      <Field
        label="Lien"
        htmlFor="snd-url"
        hint={
          url.trim() && !validUrl
            ? "Le lien doit commencer par https://"
            : platform
              ? `Plateforme détectée : ${PLATFORM_LABEL[platform] ?? "autre"}`
              : "Spotify, YouTube ou SoundCloud."
        }
      >
        <Input id="snd-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://open.spotify.com/track/…" />
      </Field>
      <Field label="Note (facultatif)" htmlFor="snd-note">
        <textarea
          id="snd-note"
          className={TEXTAREA}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Dans quelle scène elle passe…"
        />
      </Field>
    </Shell>
  );
}

// ─── Entreprise ou groupe ────────────────────────────────────────────────────

/** Choix d'un logo (Cloudinary) avec aperçu. */
function LogoPicker({
  imageUrl,
  onChange,
  currentUrl = null,
}: {
  imageUrl: string | null;
  onChange: (v: string | null) => void;
  /** Logo actuel, montré tant qu'aucun nouveau n'est choisi. */
  currentUrl?: string | null;
}) {
  const setImageUrl = onChange;
  const shown = imageUrl ?? currentUrl;
  return (
    <div className="flex items-center gap-3">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cloudinaryUrl(shown, "w_112,h_112,c_fill")}
          alt="Aperçu du logo"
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
            typeof info === "object" && info && "public_id" in info ? String(info.public_id) : "";
          if (id) setImageUrl(id);
        }}
      >
        {({ open }) => (
          <button
            type="button"
            onClick={() => open()}
            className="rounded-md border border-[#3A3E47] px-3 py-1.5 text-[13px] font-bold text-[#ECECEE] hover:border-[#6E7380]"
          >
            {imageUrl ? "Changer" : "Choisir une image"}
          </button>
        )}
      </CldUploadWidget>
      {imageUrl && (
        <button type="button" onClick={() => setImageUrl(null)} className="text-[13px] text-[#9FA5AE] underline">
          Retirer
        </button>
      )}
    </div>
  );
}

/** Photo d'équipe (Cloudinary), au format du bandeau de la page du groupe. */
function TeamPhotoPicker({
  photoUrl,
  onChange,
  currentUrl = null,
}: {
  photoUrl: string | null;
  onChange: (v: string | null) => void;
  /** Photo actuelle, montrée tant qu'aucune nouvelle n'est choisie. */
  currentUrl?: string | null;
}) {
  const shown = photoUrl ?? currentUrl;
  return (
    <div className="flex flex-col items-start gap-1.5">
      <CldUploadWidget
        uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!}
        options={{ folder: CLOUDINARY_FOLDER }}
        onSuccess={(result) => {
          const info = result?.info;
          const id =
            typeof info === "object" && info && "public_id" in info ? String(info.public_id) : "";
          if (id) onChange(id);
        }}
      >
        {({ open }) => (
          <button
            type="button"
            onClick={() => open()}
            aria-label={shown ? "Changer la photo d’équipe" : "Ajouter une photo d’équipe"}
            className="relative flex aspect-[16/7] w-full items-center justify-center overflow-hidden rounded-[10px] border border-dashed border-[#3A3E47] bg-[#18181C] text-[13px] font-bold text-[#ECECEE] hover:border-[#6E7380]"
          >
            {shown ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cloudinaryUrl(shown, "w_800,h_350,c_fill,g_faces")}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-2.5 py-1 text-[12px]">
                  Changer
                </span>
              </>
            ) : (
              "Choisir une photo"
            )}
          </button>
        )}
      </CldUploadWidget>
      {photoUrl && (
        <button type="button" onClick={() => onChange(null)} className="text-[13px] text-[#9FA5AE] underline">
          Retirer
        </button>
      )}
    </div>
  );
}

const PHOTO_HINT = "En grand sur la page du groupe. Prends une photo large, avec les visages dans la moitié haute.";

export function GroupeDialog({ onClose }: { onClose: () => void }) {
  const { send, sending } = useSend(onClose);
  const [nom, setNom] = useState("");
  const [type, setType] = useState<GroupeType>("ENTREPRISE");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [note, setNote] = useState("");

  return (
    <Shell
      title="Proposer une entreprise ou un groupe"
      onClose={onClose}
      sending={sending}
      canSubmit={nom.trim() !== ""}
      onSubmit={() => send({ kind: "groupe", nom, type, description, imageUrl, photoUrl, note })}
    >
      <Field label="Nom" htmlFor="grp-nom">
        <Input id="grp-nom" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom de l’entreprise ou du groupe" />
      </Field>
      <Field label="Type">
        <div className="flex flex-wrap gap-2">
          {GROUPE_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={cn(
                PILL,
                type === t
                  ? "border-[#2D70E9] bg-[#1A2332] font-semibold text-[#ECECEE]"
                  : "border-[#25262A] bg-[#16171B] text-[#9FA5AE] hover:border-[#3A3E47]",
              )}
            >
              {GROUPE_TYPE_META[t].label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Photo d’équipe (facultatif)" hint={PHOTO_HINT}>
        <TeamPhotoPicker photoUrl={photoUrl} onChange={setPhotoUrl} />
      </Field>
      <Field label="Logo (facultatif)" hint="Posé devant la photo, et utilisé dans la liste des groupes.">
        <LogoPicker imageUrl={imageUrl} onChange={setImageUrl} />
      </Field>
      <Field
        label="Description (facultatif)"
        htmlFor="grp-desc"
        hint="Les grades, sections et catégories sont configurés par la modération après acceptation."
      >
        <textarea
          id="grp-desc"
          className={TEXTAREA}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ce que fait le groupe, son histoire…"
        />
      </Field>
      <Field label="Note (facultatif)" htmlFor="grp-note">
        <textarea
          id="grp-note"
          className={TEXTAREA}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Précisions pour les modérateurs…"
        />
      </Field>
    </Shell>
  );
}

// ─── Modification d'une entreprise ou d'un groupe ────────────────────────────

export type GroupeEditTarget = {
  id: string;
  nom: string;
  imageUrl: string | null;
  /** Photo d'équipe en couverture, si le groupe en a une. */
  photoUrl: string | null;
  /** Description affichée (celle de la fiche de la version si elle en a une). */
  description: string;
  /** Version affichée sur la page, pour savoir quelle description modifier. */
  versionId: string | null;
  grades: { id: string; nom: string; note: string | null }[];
};

export function GroupeEditDialog({ groupe, onClose }: { groupe: GroupeEditTarget; onClose: () => void }) {
  const { send, sending } = useSend(onClose);
  const [description, setDescription] = useState(groupe.description);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>(
    Object.fromEntries(groupe.grades.map((g) => [g.id, g.note ?? ""])),
  );
  const [note, setNote] = useState("");

  const changedNotes = groupe.grades.filter((g) => (notes[g.id] ?? "").trim() !== (g.note ?? "").trim());
  const changed =
    description.trim() !== groupe.description.trim() || !!imageUrl || !!photoUrl || changedNotes.length > 0;

  return (
    <Shell
      title={`Proposer une modification : ${groupe.nom}`}
      onClose={onClose}
      sending={sending}
      canSubmit={changed}
      onSubmit={() =>
        send({
          kind: "groupe",
          groupeId: groupe.id,
          versionId: groupe.versionId,
          description,
          imageUrl,
          photoUrl,
          gradeNotes: changedNotes.map((g) => ({ gradeId: g.id, note: notes[g.id] ?? "" })),
          note,
        })
      }
    >
      <Field label={groupe.photoUrl ? "Nouvelle photo d’équipe (facultatif)" : "Photo d’équipe (facultatif)"} hint={PHOTO_HINT}>
        <TeamPhotoPicker photoUrl={photoUrl} onChange={setPhotoUrl} currentUrl={groupe.photoUrl} />
      </Field>
      <Field label={groupe.imageUrl ? "Nouveau logo (facultatif)" : "Logo (facultatif)"}>
        <LogoPicker imageUrl={imageUrl} onChange={setImageUrl} currentUrl={groupe.imageUrl} />
      </Field>
      <Field label="Description" htmlFor="grp-edit-desc">
        <textarea
          id="grp-edit-desc"
          className={cn(TEXTAREA, "min-h-28")}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ce que fait le groupe, son histoire…"
        />
      </Field>
      {groupe.grades.length > 0 && (
        <Field
          label="Explication des grades (facultatif)"
          hint="Affichée sous le nom du grade dans la hiérarchie, pour aider à comprendre qui fait quoi."
        >
          <div className="flex flex-col gap-2">
            {groupe.grades.map((g) => (
              <div key={g.id} className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold text-[#ECECEE]">{g.nom}</span>
                <Input
                  aria-label={`Explication de ${g.nom}`}
                  maxLength={120}
                  value={notes[g.id] ?? ""}
                  onChange={(e) => setNotes((p) => ({ ...p, [g.id]: e.target.value }))}
                  placeholder="Ex. étudiant en médecine, en stage…"
                />
              </div>
            ))}
          </div>
        </Field>
      )}
      <Field
        label="Note (facultatif)"
        htmlFor="grp-edit-note"
        hint="Pour un grade, une section ou un membre mal placé, explique-le ici : la modération corrigera."
      >
        <textarea
          id="grp-edit-note"
          className={TEXTAREA}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Précisions pour les modérateurs, sources…"
        />
      </Field>
    </Shell>
  );
}

// ─── Événement du lore ───────────────────────────────────────────────────────

/** Événement existant dont on propose la modification (état actuel, pour préremplir). */
export type LoreEditTarget = {
  id: string;
  versionId: string;
  titre: string;
  resume: string;
  clips: { url: string; titre: string | null }[];
  characters: PickedCharacter[];
  groupes: string[];
};

const DISCORD_INVITE = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL || "https://discord.gg/9B5dn8EVsw";

type ClipDraft = { key: number; url: string; titre: string };

/** Proposer un événement du lore, ou (avec `event`) une modification d'un événement existant. */
export function LoreDialog({ onClose, event }: { onClose: () => void; event?: LoreEditTarget }) {
  const { send, sending } = useSend(onClose);
  const [versions, setVersions] = useState<{ id: string; label: string }[]>([]);
  const [versionId, setVersionId] = useState(event?.versionId ?? "");
  const [titre, setTitre] = useState(event?.titre ?? "");
  const [resume, setResume] = useState(event?.resume ?? "");
  const [clips, setClips] = useState<ClipDraft[]>(
    (event?.clips ?? []).map((c, i) => ({ key: i, url: c.url, titre: c.titre ?? "" })),
  );
  const [characters, setCharacters] = useState<PickedCharacter[]>(event?.characters ?? []);
  const [groupes, setGroupes] = useState<string[]>(event?.groupes ?? []);
  const [note, setNote] = useState("");
  const groupeChoices = useGroupeChoices(true);

  useEffect(() => {
    fetch("/api/versions")
      .then((r) => (r.ok ? r.json() : []))
      .then((v) => Array.isArray(v) && setVersions(v))
      .catch(() => {});
  }, []);

  const filledClips = clips.filter((c) => c.url.trim());
  const badClip = filledClips.some((c) => !/^https?:\/\/\S+$/i.test(c.url.trim()));
  const updateClip = (key: number, patch: Partial<ClipDraft>) =>
    setClips(clips.map((c) => (c.key === key ? { ...c, ...patch } : c)));

  return (
    <Shell
      title={event ? "Proposer une modification du lore" : "Proposer un événement du lore"}
      onClose={onClose}
      sending={sending}
      canSubmit={!!versionId && titre.trim() !== "" && resume.trim() !== "" && !badClip}
      onSubmit={() =>
        send({
          kind: "lore",
          ...(event ? { loreEventId: event.id } : {}),
          versionId,
          titre,
          resume,
          clips: filledClips.map((c) => ({ url: c.url.trim(), titre: c.titre.trim() || null })),
          characterIds: characters.map((c) => c.id),
          groupes,
          note,
        })
      }
    >
      {/* Les blocs de texte du lore (longs, sans clips) passent par un ticket : ils demandent un vrai échange. */}
      <p className="m-0 rounded-[10px] border border-[#3A2A12] bg-[#1F1A10] px-3 py-2 text-[13px] text-[#F6D7A7]">
        Un texte de lore long et uniquement textuel (histoire d’un groupe, contexte d’une version…) ?{" "}
        <a
          href={DISCORD_INVITE}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-[#F6B26B] underline hover:text-[#FFD08A]"
        >
          Ouvre plutôt un ticket sur le Discord
        </a>
        . Ce formulaire sert aux événements de la frise, avec leurs clips.
      </p>
      <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
        <Field label="Version">
          <Select
            value={versionId || null}
            items={versions.map((v) => ({ value: v.id, label: v.id }))}
            onValueChange={(v) => setVersionId((v as string | null) ?? "")}
          >
            <SelectTrigger className="w-full" aria-label="Version">
              <SelectValue placeholder="Choisir…" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {versions.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.id} — {v.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Titre" htmlFor="lore-titre">
          <Input
            id="lore-titre"
            value={titre}
            maxLength={200}
            onChange={(e) => setTitre(e.target.value)}
            placeholder="Ex. La fusillade du Vanilla"
          />
        </Field>
      </div>
      <Field label="Résumé" htmlFor="lore-resume" hint="Ce qui s’est passé, qui était là, ce que ça a changé.">
        <textarea
          id="lore-resume"
          className={cn(TEXTAREA, "min-h-32")}
          value={resume}
          onChange={(e) => setResume(e.target.value)}
        />
      </Field>
      <Field
        label="Clips à revoir (facultatif)"
        hint={badClip ? "Chaque lien doit commencer par https://" : "YouTube, Twitch, Kick…"}
      >
        <div className="flex flex-col gap-2">
          {clips.map((c) => (
            <div key={c.key} className="flex items-center gap-2">
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                <Input
                  aria-label="Lien du clip"
                  value={c.url}
                  onChange={(e) => updateClip(c.key, { url: e.target.value })}
                  placeholder="https://clips.twitch.tv/…"
                />
                <Input
                  aria-label="Titre du clip"
                  value={c.titre}
                  maxLength={150}
                  onChange={(e) => updateClip(c.key, { titre: e.target.value })}
                  placeholder="Titre (facultatif)"
                />
              </div>
              <button
                type="button"
                aria-label="Retirer ce clip"
                onClick={() => setClips(clips.filter((x) => x.key !== c.key))}
                className="flex h-8 w-8 flex-none items-center justify-center text-[#9FA5AE] hover:text-white"
              >
                ×
              </button>
            </div>
          ))}
          {clips.length < 12 && (
            <button
              type="button"
              onClick={() => setClips([...clips, { key: Date.now(), url: "", titre: "" }])}
              className="self-start rounded-md border border-[#3A3E47] px-3 py-1.5 text-[13px] font-bold text-[#ECECEE] hover:border-[#6E7380]"
            >
              + Ajouter un clip
            </button>
          )}
        </div>
      </Field>
      <Field label="Personnages liés (facultatif)" htmlFor="lore-chars">
        {characters.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {characters.map((o) => (
              <li
                key={o.id}
                className="flex items-center gap-1 rounded-full border border-[#2D70E9] bg-[#18181C] py-1 pr-1 pl-3 text-[13px] font-semibold"
              >
                {o.nom}
                <button
                  type="button"
                  aria-label={`Retirer ${o.nom}`}
                  onClick={() => setCharacters(characters.filter((x) => x.id !== o.id))}
                  className="flex h-6 w-6 items-center justify-center text-[#9FA5AE] hover:text-white"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        {/* La clé vide la recherche après chaque ajout. */}
        <CharacterPicker
          key={characters.length}
          id="lore-chars"
          value={null}
          onChange={(o) => o && setCharacters([...characters, o])}
          excludeIds={characters.map((o) => o.id)}
          placeholder="Ajouter un personnage…"
        />
      </Field>
      <Field label="Groupes liés (facultatif)" hint="Entreprises, services publics, gangs, associations…">
        {groupes.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {groupes.map((g) => (
              <li
                key={g}
                className="flex items-center gap-1 rounded-full border border-[#9D93F5] bg-[#18181C] py-1 pr-1 pl-3 text-[13px] font-semibold"
              >
                {g}
                <button
                  type="button"
                  aria-label={`Retirer ${g}`}
                  onClick={() => setGroupes(groupes.filter((x) => x !== g))}
                  className="flex h-6 w-6 items-center justify-center text-[#9FA5AE] hover:text-white"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <SearchPicker
          key={groupes.length}
          items={groupeChoices.map((c) => c.nom).filter((n) => !groupes.includes(n))}
          value=""
          onChange={(nom) => nom && setGroupes([...groupes, nom])}
          placeholder="Ajouter un groupe…"
        />
      </Field>
      <Field label="Note (facultatif)" htmlFor="lore-note">
        <textarea
          id="lore-note"
          className={TEXTAREA}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Sources, précisions pour les modérateurs…"
        />
      </Field>
    </Shell>
  );
}
