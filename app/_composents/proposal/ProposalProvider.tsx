"use client";

import { useToast } from "@/app/_composents/toast/ToastProvider";
import type { GroupeChoice } from "@/app/_composents/proposal/GroupeChoices";
import type { Version } from "@/lib/db";
import { joinDescription, splitDescription } from "@/lib/utils";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

// ─── Champs proposables sur une fiche personnage ─────────────────────────────

export type FieldKey =
  | "nom"
  | "groupe"
  | "grade"
  | "section"
  | "groupeAutre"
  | "gradeAutre"
  | "noteMetier"
  | "noteAutre"
  | "versionMetier"
  | "versionAutre"
  | "role"
  | "etatVie"
  | "joueur"
  | "versionId"
  | "lienReddif"
  | "histoire"
  | "prison"
  | "mort";

export type ProposalValues = Record<FieldKey, string>;

export const FIELD_LABEL: Record<FieldKey, string> = {
  nom: "Nom",
  groupe: "Métier (entreprise ou service public)",
  grade: "Grade du métier",
  section: "Section(s) du métier",
  groupeAutre: "Groupe (gang, orga, association…)",
  gradeAutre: "Grade du groupe",
  noteMetier: "Précision dans le métier",
  noteAutre: "Précision dans le groupe",
  versionMetier: "Version du métier",
  versionAutre: "Version du groupe",
  role: "Rôle",
  etatVie: "État de vie",
  joueur: "Joueur",
  versionId: "Version du perso",
  lienReddif: "Rediffusion",
  histoire: "Histoire",
  prison: "Motif de l’incarcération",
  mort: "Cause de la mort",
};

export const ROLE_LABEL: Record<string, string> = {
  civil: "Civil",
  illegal: "Illégal",
};

export const ETAT_LABEL: Record<string, string> = {
  EN_VIE: "En vie",
  MORT: "Mort",
  PARTI: "Parti",
  DISPARU: "Disparu",
  PRISON: "En prison",
};

/** Texte affiché pour une valeur (libellé des listes, « — » si vide). */
export function displayValue(key: FieldKey, value: string): string {
  if (!value) return "—";
  if (key === "role") return ROLE_LABEL[value] ?? value;
  if (key === "etatVie") return ETAT_LABEL[value] ?? value;
  return value;
}

/** Champs « ajoutés » (vides au départ) : une valeur saisie s'ajoute à la fiche. */
export const ADDITIVE: FieldKey[] = ["grade", "section", "gradeAutre", "lienReddif"];

export type ProposalInitial = {
  values: ProposalValues;
  /** Valeur actuelle à afficher sous les champs ajoutés (grade, section). */
  current: Partial<Record<FieldKey, string>>;
  description: string;
};

type Stored = {
  values: ProposalValues;
  imageUrl: string | null;
  note: string;
};

type Options = { versions: Version[]; choices: GroupeChoice[]; joueurs: string[] };

type Ctx = {
  characterId: string;
  initial: ProposalInitial;
  editing: boolean;
  values: ProposalValues;
  imageUrl: string | null;
  note: string;
  openField: FieldKey | "image" | null;
  reviewOpen: boolean;
  sending: boolean;
  options: Options;
  changed: FieldKey[];
  count: number;
  start: () => void;
  stop: () => void;
  setValue: (k: FieldKey, v: string) => void;
  resetField: (k: FieldKey) => void;
  resetAll: () => void;
  setImageUrl: (v: string | null) => void;
  setNote: (v: string) => void;
  setOpenField: (k: FieldKey | "image" | null) => void;
  setReviewOpen: (v: boolean) => void;
  submit: () => Promise<void>;
};

const ProposalContext = createContext<Ctx | null>(null);

export function useProposal(): Ctx {
  const ctx = useContext(ProposalContext);
  if (!ctx) throw new Error("useProposal doit être utilisé dans <ProposalProvider>");
  return ctx;
}

const storageKey = (id: string) => `proposal-draft:${id}`;

export function ProposalProvider({
  characterId,
  initial,
  children,
}: {
  characterId: string;
  initial: ProposalInitial;
  children: React.ReactNode;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<ProposalValues>(initial.values);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [openField, setOpenField] = useState<FieldKey | "image" | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [options, setOptions] = useState<Options>({
    versions: [],
    choices: [],
    joueurs: [],
  });
  const loaded = useRef(false);
  const optionsLoaded = useRef(false);

  // Brouillon : on retrouve les changements non envoyés de cette fiche.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(characterId));
      if (!raw) return;
      const saved = JSON.parse(raw) as Stored;
      // Lecture d'un système externe (localStorage) au montage : impossible pendant le rendu
      // sans casser l'hydratation, d'où le setState ici.
      /* eslint-disable react-hooks/set-state-in-effect */
      setValues({ ...initial.values, ...saved.values });
      setImageUrl(saved.imageUrl ?? null);
      setNote(saved.note ?? "");
      setEditing(true);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      /* brouillon illisible : on repart de la fiche */
    } finally {
      loaded.current = true;
    }
    // Une seule fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [characterId]);

  const changed = useMemo(
    () =>
      (Object.keys(initial.values) as FieldKey[]).filter(
        (k) =>
          values[k].trim() !== initial.values[k].trim() &&
          // Vider un champ n'est pas une proposition : l'API ignore les valeurs vides.
          values[k].trim() !== "",
      ),
    [values, initial.values],
  );
  const count = changed.length + (imageUrl ? 1 : 0);

  // Sauvegarde automatique (seulement quand il y a quelque chose à garder).
  useEffect(() => {
    if (!loaded.current) return;
    try {
      if (count === 0 && !note.trim()) {
        localStorage.removeItem(storageKey(characterId));
      } else {
        const data: Stored = { values, imageUrl, note };
        localStorage.setItem(storageKey(characterId), JSON.stringify(data));
      }
    } catch {
      /* stockage indisponible : le brouillon ne survit pas au rechargement */
    }
  }, [values, imageUrl, note, count, characterId]);

  const loadOptions = useCallback(() => {
    if (optionsLoaded.current) return;
    optionsLoaded.current = true;
    Promise.all([
      fetch("/api/versions").then((r) => r.json()),
      fetch("/api/groupes/choix").then((r) => r.json()),
      fetch("/api/players").then((r) => r.json()),
    ])
      .then(([v, g, p]) =>
        setOptions({
          versions: v ?? [],
          choices: g ?? [],
          joueurs: (p ?? []).map((x: { pseudo: string }) => x.pseudo),
        }),
      )
      .catch(() => {
        optionsLoaded.current = false;
      });
  }, []);

  const start = useCallback(() => {
    setEditing(true);
    loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    if (editing) loadOptions();
  }, [editing, loadOptions]);

  const stop = useCallback(() => {
    setEditing(false);
    setOpenField(null);
  }, []);

  const setValue = useCallback(
    (k: FieldKey, v: string) => setValues((p) => ({ ...p, [k]: v })),
    [],
  );
  const resetField = useCallback(
    (k: FieldKey) => setValues((p) => ({ ...p, [k]: initial.values[k] })),
    [initial.values],
  );
  const resetAll = useCallback(() => {
    setValues(initial.values);
    setImageUrl(null);
    setNote("");
    setOpenField(null);
  }, [initial.values]);

  const submit = useCallback(async () => {
    setSending(true);
    const body: Record<string, unknown> = { characterId, note, imageUrl };
    for (const k of changed) {
      if (k === "histoire" || k === "prison" || k === "mort") continue;
      body[k] = values[k];
    }
    // Grade et sections s'appliquent à un groupe : on l'envoie même s'il n'a pas changé.
    if ((changed.includes("grade") || changed.includes("section")) && values.groupe.trim()) {
      body.groupe = values.groupe;
    }
    if (changed.includes("noteMetier") && values.groupe.trim()) {
      body.groupe = values.groupe;
    }
    // La version d'un passage dans le parcours s'applique aussi à un groupe.
    if (changed.includes("versionMetier") && values.groupe.trim()) {
      body.groupe = values.groupe;
    }
    if (
      (changed.includes("gradeAutre") || changed.includes("noteAutre") || changed.includes("versionAutre")) &&
      values.groupeAutre.trim()
    ) {
      body.groupeAutre = values.groupeAutre;
    }
    if (changed.some((k) => k === "histoire" || k === "prison" || k === "mort")) {
      body.description = joinDescription({
        ...splitDescription(initial.description),
        histoire: values.histoire,
        prison: values.prison,
        mort: values.mort,
      });
    }
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      try {
        localStorage.removeItem(storageKey(characterId));
      } catch {
        /* sans importance */
      }
      setValues(initial.values);
      setImageUrl(null);
      setNote("");
      setReviewOpen(false);
      setEditing(false);
      setOpenField(null);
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
        text: "Tes changements sont gardés, tu peux réessayer.",
      });
    } finally {
      setSending(false);
    }
  }, [changed, characterId, imageUrl, initial.description, initial.values, note, toast, values]);

  const ctx: Ctx = {
    characterId,
    initial,
    editing,
    values,
    imageUrl,
    note,
    openField,
    reviewOpen,
    sending,
    options,
    changed,
    count,
    start,
    stop,
    setValue,
    resetField,
    resetAll,
    setImageUrl,
    setNote,
    setOpenField,
    setReviewOpen,
    submit,
  };

  return <ProposalContext.Provider value={ctx}>{children}</ProposalContext.Provider>;
}
