"use client";

import ImageUpload from "@/app/_composents/admin/ImageUpload";
import SearchSelect from "@/app/_composents/admin/SearchSelect";
import {
  Button,
  ButtonLink,
  Field,
  Notice,
  PageHeader,
  Panel,
  Select,
  TextInput,
  inputCls,
} from "@/app/_composents/admin/ui";
import { MentionTextarea, type MentionCharacter } from "@/app/_composents/MentionTextarea";
import {
  deleteGroupe,
  mergeGroupe,
  saveGroupe,
} from "@/lib/admin/actions/groupes";
import { slugify } from "@/lib/admin/slug";
import {
  CATEGORIE_TYPES,
  GROUPE_JURIDICTIONS,
  GROUPE_JURIDICTION_LABEL,
  GROUPE_STATUTS,
  GROUPE_STATUT_LABEL,
  GROUPE_TYPES,
  GROUPE_TYPE_META,
  MATRICULE_LABEL_DEFAULT,
  MATRICULE_TYPES,
  groupeHref,
  type GroupeJuridiction,
  type GroupeStatut,
  type GroupeType,
} from "@/lib/groupe-types";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { anton } from "@/lib/fonts";
import { cn, splitDescription, updateDescription } from "@/lib/utils";
import SectionGradesEditor, { newGradeKey, type SectionGradeRow } from "@/app/_composents/admin/SectionGradesEditor";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import MembersPanel, { type Candidate, type MemberRow } from "./MembersPanel";
import { pick } from "@/app/_composents/v3/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Grade = {
  key: string;
  id: string | null;
  nom: string;
  color: string;
  /** Courte explication affichée sous le nom du grade dans la hiérarchie. */
  note: string;
  members: number;
};
type Section = { key: string; id: string | null; nom: string; color: string; members: number; grades: SectionGradeRow[] };
type SectionModele = {
  id: string;
  nom: string;
  sections: { nom: string; color: string | null; grades: { nom: string; color: string | null }[] }[];
};
type G = {
  id: string | null;
  nom: string;
  slug: string;
  color: string;
  description: string;
  imageUrl: string | null;
  photoUrl?: string | null; // photo d'équipe ; undefined : table absente (migration non appliquée)
  type: GroupeType;
  statut: "" | GroupeStatut;
  juridiction: "" | GroupeJuridiction;
  dissous: boolean;
  // Fiche par version (clé = id de version) ; null : tables absentes, un seul état « dissous ».
  fiches: Record<string, Fiche> | null;
  matriculeLabel: string;
  categorieId: string | null;
  grades: Grade[];
  gradeModeleId: string | null; // modèle de grades lié (ses changements se répercutent ici)
  sectionModeleId: string | null; // modèle de sections lié (services publics)
  sections: Section[] | null; // null : tables absentes (migration non appliquée)
};
type Fiche = { description: string; dissous: boolean; raison: string };
type VersionOption = { id: string; color: string };
type Categorie = { id: string; nom: string; type: GroupeType };
type Modele = {
  id: string;
  nom: string;
  type: GroupeType | null;
  grades: { nom: string; color: string | null }[];
};

// Couleurs proposées par défaut pour un nouveau grade, du plus haut au plus bas.
// Libre à l'admin de les changer : rien n'impose une hiérarchie "militaire" type.
const GRADE_PALETTE = [
  "#E4B44A",
  "#CDB4FF",
  "#6EE7A0",
  "#FF8A8E",
  "#C98BFF",
  "#B9ABCF",
];

let seq = 0;

/**
 * Range des lignes dans l'ordre d'un modèle : chaque ligne qui porte le nom d'un élément du modèle suit son ordre,
 * et une ligne propre au groupe reste juste après celle qui la précédait (même règle que la synchronisation).
 */
type EditorTab = "membres" | "general" | "grades" | "sections" | "versions";

function orderLikeModele<T extends { nom: string }>(rows: T[], modeleNames: string[]): T[] {
  const norm = (x: string) => x.trim().toLowerCase();
  const rank = new Map(modeleNames.map((n, i) => [norm(n), i]));
  const head: T[] = [];
  const blocks: T[][] = [];
  for (const r of rows) {
    if (rank.has(norm(r.nom))) blocks.push([r]);
    else if (blocks.length) blocks[blocks.length - 1].push(r);
    else head.push(r);
  }
  blocks.sort((a, b) => rank.get(norm(a[0].nom))! - rank.get(norm(b[0].nom))!);
  return [...head, ...blocks.flat()];
}

export default function GroupeEditor({
  initial,
  backHref,
  members,
  presence,
  others,
  categories,
  modeles,
  sectionModeles,
  characters,
  versionOptions,
  memberRows,
  candidates,
  defaultVersion,
}: {
  initial: G;
  backHref: string;
  members: number;
  presence: { id: string; color: string; count: number }[];
  others: { id: string; nom: string }[];
  categories: Categorie[];
  modeles: Modele[];
  sectionModeles: SectionModele[];
  characters: MentionCharacter[];
  versionOptions: VersionOption[];
  memberRows: MemberRow[];
  candidates: Candidate[];
  defaultVersion: string;
}) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [mergeTarget, setMergeTarget] = useState<string | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  // Le nombre de membres par grade n'est qu'un affichage : il ne compte pas comme une modification.
  const form = (x: G) => JSON.stringify(x, (k, v) => (k === "members" ? undefined : v));
  const dirty = form(f) !== form(initial);
  const gradeCount = (id: string | null) => initial.grades.find((g) => g.id === id)?.members ?? 0;
  // L'éditeur est découpé en onglets ; tout reste dans le même formulaire (un seul « Enregistrer »).
  const [tab, setTab] = useState<EditorTab>(initial.id ? "membres" : "general");

  const setGrades = (grades: Grade[]) => setF({ ...f, grades });
  const [modeleId, setModeleId] = useState(initial.gradeModeleId ?? "");
  const perVersion = f.fiches !== null;
  // Version affichée dans le panneau « Par version » : la plus récente qui a déjà une fiche, sinon la plus récente.
  const [ficheVersion, setFicheVersion] = useState(
    () =>
      versionOptions.find((v) => initial.fiches?.[v.id])?.id ??
      versionOptions[0]?.id ??
      "",
  );
  const fiche: Fiche = f.fiches?.[ficheVersion] ?? {
    description: "",
    dissous: false,
    raison: "",
  };
  const setFiche = (patch: Partial<Fiche>) => {
    const next = { ...fiche, ...patch };
    const fiches = { ...(f.fiches ?? {}) };
    // Une fiche vide n'existe pas : on la retire pour ne pas rendre le formulaire « modifié » à tort.
    if (!next.description.trim() && !next.dissous && !next.raison.trim()) {
      delete fiches[ficheVersion];
    } else {
      fiches[ficheVersion] = next;
    }
    setF({ ...f, fiches });
  };
  const modelesFor = modeles.filter((m) => !m.type || m.type === f.type || m.id === f.gradeModeleId);
  const linkedModele = modeles.find((m) => m.id === f.gradeModeleId) ?? null;
  const applyModele = () => {
    const m = modeles.find((x) => x.id === modeleId);
    if (!m) return;
    const have = new Set(f.grades.map((g) => g.nom.trim().toLowerCase()));
    const add = m.grades.filter((g) => !have.has(g.nom.trim().toLowerCase()));
    const names = m.grades.map((g) => g.nom);
    if (add.length === 0) {
      setF({ ...f, gradeModeleId: m.id, grades: orderLikeModele(f.grades, names) });
      setMsg({ tone: "ok", text: `Tous les grades de « ${m.nom} » sont déjà là ; groupe lié au modèle, ordre du modèle repris. Pense à enregistrer.` });
      return;
    }
    setF({
      ...f,
      gradeModeleId: m.id,
      grades: orderLikeModele(
        [
          ...f.grades,
          ...add.map((g, i) => ({
            key: `new-${++seq}`,
            id: null,
            nom: g.nom,
            color: g.color ?? GRADE_PALETTE[(f.grades.length + i) % GRADE_PALETTE.length],
            note: "",
            members: 0,
          })),
        ],
        names,
      ),
    });
    setMsg({
      tone: "ok",
      text: `${add.length} grade(s) ajouté(s) depuis « ${m.nom} », groupe lié au modèle. Pense à enregistrer.`,
    });
  };
  const [sModeleId, setSModeleId] = useState(initial.sectionModeleId ?? "");
  const linkedSectionModele = sectionModeles.find((m) => m.id === f.sectionModeleId) ?? null;
  const sections = f.sections ?? [];
  const setSections = (next: Section[]) => setF({ ...f, sections: next });
  const applySectionModele = () => {
    const m = sectionModeles.find((x) => x.id === sModeleId);
    if (!m) return;
    const norm = (x: string) => x.trim().toLowerCase();
    const have = new Set(sections.map((g) => norm(g.nom)));
    const add = m.sections.filter((g) => !have.has(norm(g.nom)));
    // Sections déjà présentes : on y ajoute les grades du modèle qui manquent.
    let gradesAdded = 0;
    const completed = sections.map((sc) => {
      const ms = m.sections.find((x) => norm(x.nom) === norm(sc.nom));
      if (!ms) return sc;
      const haveG = new Set(sc.grades.map((x) => norm(x.nom)));
      const missing = ms.grades.filter((x) => !haveG.has(norm(x.nom)));
      gradesAdded += missing.length;
      return missing.length
        ? {
            ...sc,
            grades: [
              ...sc.grades,
              ...missing.map((x) => ({ key: newGradeKey(), id: null, nom: x.nom, color: x.color ?? "" })),
            ],
          }
        : sc;
    });
    setF({
      ...f,
      sectionModeleId: m.id,
      // Sections et grades de chaque section rangés dans l'ordre du modèle.
      sections: orderLikeModele(
        [
          ...completed,
          ...add.map((g, i) => ({
            key: `new-${++seq}`,
            id: null,
            nom: g.nom,
            color: g.color ?? GRADE_PALETTE[(sections.length + i) % GRADE_PALETTE.length],
            members: 0,
            grades: g.grades.map((x) => ({ key: newGradeKey(), id: null, nom: x.nom, color: x.color ?? "" })),
          })),
        ],
        m.sections.map((x) => x.nom),
      ).map((sc) => {
        const ms = m.sections.find((x) => norm(x.nom) === norm(sc.nom));
        return ms ? { ...sc, grades: orderLikeModele(sc.grades, ms.grades.map((x) => x.nom)) } : sc;
      }),
    });
    setMsg({
      tone: "ok",
      text: `${add.length} section(s) et ${gradesAdded} grade(s) ajouté(s) depuis « ${m.nom} », service lié au modèle. Pense à enregistrer.`,
    });
  };
  const moveSection = (i: number, to: number) => {
    if (to < 0 || to >= sections.length) return;
    const g = [...sections];
    const [x] = g.splice(i, 1);
    g.splice(to, 0, x);
    setSections(g);
  };
  const moveGrade = (i: number, to: number) => {
    if (to < 0 || to >= f.grades.length) return;
    const g = [...f.grades];
    const [x] = g.splice(i, 1);
    g.splice(to, 0, x);
    setGrades(g);
  };

  const save = () =>
    start(async () => {
      setMsg(null);
      const r = await saveGroupe(f.id, {
        nom: f.nom,
        slug: f.slug,
        color: f.color,
        description: f.description,
        imageUrl: f.imageUrl,
        photoUrl: f.photoUrl,
        type: f.type,
        statut: f.statut || null,
        juridiction: f.juridiction || null,
        dissous: f.dissous,
        fiches: f.fiches
          ? Object.entries(f.fiches).map(([versionId, x]) => ({
              versionId,
              description: x.description,
              dissous: x.dissous,
              raison: x.raison,
            }))
          : null,
        matriculeLabel: f.matriculeLabel,
        categorieId: f.categorieId,
        grades: f.grades.map((g) => ({
          id: g.id,
          nom: g.nom,
          color: g.color || null,
          note: g.note || null,
        })),
        gradeModeleId: f.gradeModeleId,
        sectionModeleId: f.sectionModeleId,
        sections:
          f.sections && f.type === "SERVICE_PUBLIC"
            ? f.sections.map((g) => ({
                id: g.id,
                nom: g.nom,
                color: g.color || null,
                grades: g.grades.map((x) => ({ id: x.id ?? null, nom: x.nom, color: x.color || null })),
              }))
            : null,
      });
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      router.push(backHref);
      router.refresh();
    });

  const remove = () => {
    if (!f.id) return;
    if (!confirmDelete) return setConfirmDelete(true);
    start(async () => {
      const r = await deleteGroupe(f.id!);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      router.push(backHref);
      router.refresh();
    });
  };

  const merge = () =>
    start(async () => {
      if (!f.id || !mergeTarget) return;
      const r = await mergeGroupe(f.id, mergeTarget);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      router.push(`/admin/groupes/${mergeTarget}`);
      router.refresh();
    });

  return (
    <>
      <PageHeader
        back={{ href: backHref, label: "Organisations" }}
        title={f.nom || "Nouvelle organisation"}
        meta={
          f.id
            ? `${members} membre${members > 1 ? "s" : ""}, ${presence.length} période${presence.length > 1 ? "s" : ""}`
            : "Pas encore enregistré"
        }
        actions={
          <>
            {f.id && (
              <ButtonLink href={groupeHref(initial)} target="_blank">
                Voir sur le site
              </ButtonLink>
            )}
            <Button
              variant="primary"
              disabled={pending || !dirty}
              onClick={save}
            >
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </>
        }
      />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      <div role="tablist" aria-label="Parties de l’organisation" className="flex flex-wrap gap-1.5">
        {(
          [
            ...(f.id ? [{ key: "membres", label: "Membres" }] : []),
            { key: "grades", label: "Grades" },
            ...(f.type === "SERVICE_PUBLIC" && f.sections ? [{ key: "sections", label: "Sections" }] : []),
            { key: "general", label: "Infos" },
            ...(perVersion && versionOptions.length > 0 ? [{ key: "versions", label: "Par version" }] : []),
          ] as { key: EditorTab; label: string }[]
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(pick(false), tab === t.key && "bg-lilac text-ink hover:bg-lilac")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "membres" && f.id && (
        <MembersPanel
          groupeId={f.id}
          type={initial.type}
          color={initial.color}
          members={memberRows}
          grades={initial.grades.flatMap((g) => (g.id ? [{ id: g.id, nom: g.nom, color: g.color || null }] : []))}
          sections={(initial.sections ?? []).flatMap((x) =>
            x.id
              ? [{ id: x.id, nom: x.nom, color: x.color || null, grades: x.grades.flatMap((y) => (y.id ? [{ id: y.id, nom: y.nom }] : [])) }]
              : [],
          )}
          versions={versionOptions}
          candidates={candidates}
          defaultVersion={defaultVersion}
        />
      )}

      <div className={cn("flex flex-wrap items-start gap-5", tab === "membres" && !dirty && "hidden")}>
        <form
          className="flex min-w-0 flex-[999_1_560px] flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {tab === "general" && (
          <Panel legend="Identité">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label="Nom">
                <TextInput
                  value={f.nom}
                  required
                  onChange={(e) =>
                    setF({
                      ...f,
                      nom: e.target.value,
                      slug: slugTouched ? f.slug : slugify(e.target.value),
                    })
                  }
                />
              </Field>
              <Field label="Slug">
                <span className="flex items-center">
                  <span className="flex min-h-10 items-center rounded-l-md border border-r-0 border-[#4D3F63] bg-[#251C33] px-2.5 text-[14px] font-normal text-soft">
                    {GROUPE_TYPE_META[f.type].base}/
                  </span>
                  <TextInput
                    value={f.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setF({ ...f, slug: e.target.value });
                    }}
                    className="rounded-l-none"
                  />
                </span>
              </Field>
              <Field
                label="Type"
                hint="Détermine la section du site : groupes, entreprises ou services publics. Seuls les deux derniers apparaissent dans le parcours d’un perso."
              >
                <Select
                  value={f.type}
                  onChange={(e) => {
                    const type = e.target.value as GroupeType;
                    // Un libellé resté à sa valeur par défaut suit le type (matricule ↔ juridiction).
                    const isDefault = Object.values(MATRICULE_LABEL_DEFAULT).includes(
                      f.matriculeLabel,
                    );
                    setF({
                      ...f,
                      type,
                      categorieId: null,
                      matriculeLabel:
                        isDefault && MATRICULE_LABEL_DEFAULT[type]
                          ? MATRICULE_LABEL_DEFAULT[type]!
                          : f.matriculeLabel,
                    });
                  }}
                >
                  {GROUPE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {GROUPE_TYPE_META[t].label}
                    </option>
                  ))}
                </Select>
              </Field>
              {CATEGORIE_TYPES.includes(f.type) && (
                <Field
                  label="Catégorie"
                  hint="Se gère dans Données › Catégories."
                >
                  <Select
                    value={f.categorieId ?? ""}
                    onChange={(e) =>
                      setF({ ...f, categorieId: e.target.value || null })
                    }
                  >
                    <option value="">Aucune (Autres)</option>
                    {categories
                      .filter((c) => c.type === f.type)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nom}
                        </option>
                      ))}
                  </Select>
                </Field>
              )}
              {f.type === "ENTREPRISE" && (
                <Field
                  label="Juridiction"
                  hint="Nord, Sud, ou Les deux. Affichée sur la fiche de l'entreprise."
                >
                  <Select
                    value={f.juridiction}
                    onChange={(e) =>
                      setF({
                        ...f,
                        juridiction: e.target.value as "" | GroupeJuridiction,
                      })
                    }
                  >
                    <option value="">Aucune</option>
                    {GROUPE_JURIDICTIONS.map((j) => (
                      <option key={j} value={j}>
                        {GROUPE_JURIDICTION_LABEL[j]}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              {f.type === "GROUPE" && (
                <Field
                  label="Catégorie"
                  hint="Indé, Gang, Orga, GM ou Civil (liste fixe)."
                >
                  <Select
                    value={f.statut}
                    onChange={(e) =>
                      setF({ ...f, statut: e.target.value as "" | GroupeStatut })
                    }
                  >
                    <option value="">Aucune</option>
                    {GROUPE_STATUTS.map((s) => (
                      <option key={s} value={s}>
                        {GROUPE_STATUT_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              {perVersion ? (
                <p className="m-0 text-[14px] text-soft sm:col-span-2">
                  L’état « dissous » se règle version par version, dans
                  l’onglet « Versions ».
                  {f.dissous && (
                    <strong className="ml-1 text-[#FF8A8E]">
                      Actuellement : dissous.
                    </strong>
                  )}
                </p>
              ) : (
                <label className="flex items-center gap-2 text-[14px] font-semibold text-[#D6CBE6] sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={f.dissous}
                    onChange={(e) => setF({ ...f, dissous: e.target.checked })}
                    className="h-4 w-4"
                  />
                  Groupe dissous
                </label>
              )}
              {MATRICULE_TYPES.includes(f.type) && (
                <Field
                  label="Libellé du numéro"
                  hint="Affiché devant le numéro ou le texte du membre (ex. « matricule 245 », « juridiction LS »). Vide : seule la valeur est affichée."
                  className="sm:col-span-2"
                >
                  <TextInput
                    value={f.matriculeLabel}
                    placeholder={MATRICULE_LABEL_DEFAULT[f.type] ?? ""}
                    onChange={(e) =>
                      setF({ ...f, matriculeLabel: e.target.value })
                    }
                  />
                </Field>
              )}
              <Field
                label="Couleur"
                className="sm:col-span-2"
                hint="Sert aussi d’accent sur la fiche de chaque membre."
              >
                <span className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Choisir la couleur"
                    value={f.color}
                    onChange={(e) => setF({ ...f, color: e.target.value })}
                    className="h-10 w-12 flex-none cursor-pointer rounded-md border border-[#4D3F63] bg-transparent p-1"
                  />
                  <TextInput
                    value={f.color}
                    onChange={(e) => setF({ ...f, color: e.target.value })}
                    className="max-w-35 font-mono"
                    aria-label="Couleur (hex)"
                  />
                </span>
              </Field>
              {presence.length > 0 && (
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="text-[14px] font-semibold text-[#D6CBE6]">
                    Présent sur
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    {presence.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex min-h-8 items-center rounded-full px-3 text-[14px] font-bold text-ink"
                        style={{ background: p.color }}
                      >
                        {p.id}, {p.count}
                      </span>
                    ))}
                  </span>
                  <span className="text-[14px] text-soft">
                    Calculé automatiquement à partir des persos du groupe.
                  </span>
                </div>
              )}
            </div>
          </Panel>
          )}

          {tab === "grades" && (
          <Panel
            legend="Grades"
            aside={
              <span className="text-[14px] text-soft">
                Du plus haut au plus bas
              </span>
            }
          >
            <div className="flex flex-col gap-2">
              {modelesFor.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-line p-2">
                  <Select
                    aria-label="Modèle de grades"
                    value={modeleId}
                    onChange={(e) => setModeleId(e.target.value)}
                    className="min-w-40 flex-[1_1_180px]"
                  >
                    <option value="">Modèle de grades…</option>
                    {modelesFor.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nom}
                      </option>
                    ))}
                  </Select>
                  <Button disabled={!modeleId} onClick={applyModele}>
                    {modeleId && modeleId === f.gradeModeleId ? "Compléter" : "Appliquer et lier"}
                  </Button>
                  {linkedModele && (
                    <Button
                      onClick={() => {
                        setF({ ...f, gradeModeleId: null });
                        setModeleId("");
                      }}
                    >
                      Délier
                    </Button>
                  )}
                  <span className="w-full text-[14px] text-soft">
                    {linkedModele
                      ? `Lié à « ${linkedModele.nom} » : ses changements (ajout, renommage, suppression, ordre) se répercutent sur ces grades. Les grades ajoutés ici restent propres au groupe.`
                      : "Ajoute les grades qui manquent, sans en retirer, et lie le groupe au modèle pour qu’il suive ses changements."}
                  </span>
                </div>
              )}
              {f.grades.length === 0 && (
                <p className="m-0 text-[14px] text-soft">
                  Aucun grade. Les membres seront listés sans hiérarchie.
                </p>
              )}
              {f.grades.map((g, i) => (
                <div
                  key={g.key}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-[#0B0710] p-2"
                >
                  <span className="flex flex-none flex-col">
                    <button
                      type="button"
                      aria-label={`Monter ${g.nom || "ce grade"}`}
                      disabled={i === 0}
                      onClick={() => moveGrade(i, i - 1)}
                      className="flex h-4 w-7 items-center justify-center text-soft hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Descendre ${g.nom || "ce grade"}`}
                      disabled={i === f.grades.length - 1}
                      onClick={() => moveGrade(i, i + 1)}
                      className="flex h-4 w-7 items-center justify-center text-soft hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </span>
                  <TextInput
                    aria-label="Nom du grade"
                    placeholder="Ex. Sergent"
                    value={g.nom}
                    onChange={(e) =>
                      setGrades(
                        f.grades.map((x) =>
                          x.key === g.key ? { ...x, nom: e.target.value } : x,
                        ),
                      )
                    }
                    className="min-w-40 flex-[1_1_200px]"
                  />
                  <span className="flex flex-none items-center gap-1.5">
                    <input
                      type="color"
                      aria-label={`Couleur de ${g.nom || "ce grade"}`}
                      value={g.color || "#B9ABCF"}
                      onChange={(e) =>
                        setGrades(
                          f.grades.map((x) =>
                            x.key === g.key
                              ? { ...x, color: e.target.value }
                              : x,
                          ),
                        )
                      }
                      className="h-9 w-10 cursor-pointer rounded-md border border-[#4D3F63] bg-transparent p-1"
                    />
                    <TextInput
                      aria-label={`Couleur de ${g.nom || "ce grade"} (hex)`}
                      value={g.color}
                      onChange={(e) =>
                        setGrades(
                          f.grades.map((x) =>
                            x.key === g.key
                              ? { ...x, color: e.target.value }
                              : x,
                          ),
                        )
                      }
                      placeholder="#B9ABCF"
                      className="w-24 flex-none font-mono"
                    />
                  </span>
                  <span className="w-22 flex-none text-[14px] text-soft">
                    {f.grades.some((x) => x.key === g.key) && gradeCount(g.id)
                      ? `${gradeCount(g.id)} membre${gradeCount(g.id) > 1 ? "s" : ""}`
                      : ""}
                  </span>
                  <button
                    type="button"
                    aria-label={`Retirer ${g.nom || "ce grade"}`}
                    onClick={() =>
                      setGrades(f.grades.filter((x) => x.key !== g.key))
                    }
                    className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-line text-soft hover:text-[#FF8A8E]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <TextInput
                    aria-label={`Explication de ${g.nom || "ce grade"}`}
                    placeholder="Explication (facultatif) : ex. étudiant en médecine, en stage…"
                    maxLength={120}
                    value={g.note}
                    onChange={(e) =>
                      setGrades(
                        f.grades.map((x) =>
                          x.key === g.key ? { ...x, note: e.target.value } : x,
                        ),
                      )
                    }
                    className="w-full basis-full"
                  />
                </div>
              ))}
              <Button
                className="self-start"
                onClick={() =>
                  setGrades([
                    ...f.grades,
                    {
                      key: `new-${++seq}`,
                      id: null,
                      nom: "",
                      color: GRADE_PALETTE[f.grades.length % GRADE_PALETTE.length],
                      note: "",
                      members: 0,
                    },
                  ])
                }
              >
                + Ajouter un grade
              </Button>
              <span className="text-[14px] text-soft">
                L’ordre range la hiérarchie sur la page du groupe. Retirer un
                grade laisse ses membres sans grade.
              </span>
            </div>
          </Panel>

          )}

          {tab === "sections" && f.type === "SERVICE_PUBLIC" && f.sections !== null && (
            <Panel
              legend="Sections"
              aside={<span className="text-[14px] text-soft">DOA, Crime, K-9…</span>}
            >
              <div className="flex flex-col gap-2">
                {sectionModeles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-line p-2">
                    <Select
                      aria-label="Modèle de sections"
                      value={sModeleId}
                      onChange={(e) => setSModeleId(e.target.value)}
                      className="min-w-40 flex-[1_1_180px]"
                    >
                      <option value="">Modèle de sections…</option>
                      {sectionModeles.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nom}
                        </option>
                      ))}
                    </Select>
                    <Button disabled={!sModeleId} onClick={applySectionModele}>
                      {sModeleId && sModeleId === f.sectionModeleId ? "Compléter" : "Appliquer et lier"}
                    </Button>
                    {linkedSectionModele && (
                      <Button
                        onClick={() => {
                          setF({ ...f, sectionModeleId: null });
                          setSModeleId("");
                        }}
                      >
                        Délier
                      </Button>
                    )}
                    <span className="w-full text-[14px] text-soft">
                      {linkedSectionModele
                        ? `Lié à « ${linkedSectionModele.nom} » : ses changements (ajout, renommage, suppression, ordre, grades de section) se répercutent sur ces sections. Les sections et grades ajoutés ici restent propres au service.`
                        : "Ajoute les sections et grades qui manquent, sans en retirer, et lie le service au modèle pour qu’il suive ses changements."}
                    </span>
                  </div>
                )}
                {sections.length === 0 && (
                  <p className="m-0 text-[14px] text-soft">
                    Aucune section. La page du service n’affiche que les grades.
                  </p>
                )}
                {sections.map((g, i) => (
                  <div
                    key={g.key}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-[#0B0710] p-2"
                  >
                    <span className="flex flex-none flex-col">
                      <button
                        type="button"
                        aria-label={`Monter ${g.nom || "cette section"}`}
                        disabled={i === 0}
                        onClick={() => moveSection(i, i - 1)}
                        className="flex h-4 w-7 items-center justify-center text-soft hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Descendre ${g.nom || "cette section"}`}
                        disabled={i === sections.length - 1}
                        onClick={() => moveSection(i, i + 1)}
                        className="flex h-4 w-7 items-center justify-center text-soft hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </span>
                    <TextInput
                      aria-label="Nom de la section"
                      placeholder="Ex. K-9"
                      value={g.nom}
                      onChange={(e) =>
                        setSections(sections.map((x) => (x.key === g.key ? { ...x, nom: e.target.value } : x)))
                      }
                      className="min-w-40 flex-[1_1_200px]"
                    />
                    <input
                      type="color"
                      aria-label={`Couleur de ${g.nom || "cette section"}`}
                      value={g.color || "#B9ABCF"}
                      onChange={(e) =>
                        setSections(sections.map((x) => (x.key === g.key ? { ...x, color: e.target.value } : x)))
                      }
                      className="h-9 w-10 flex-none cursor-pointer rounded-md border border-[#4D3F63] bg-transparent p-1"
                    />
                    <span className="w-22 flex-none text-[14px] text-soft">
                      {g.members ? `${g.members} membre${g.members > 1 ? "s" : ""}` : ""}
                    </span>
                    <button
                      type="button"
                      aria-label={`Retirer ${g.nom || "cette section"}`}
                      onClick={() => setSections(sections.filter((x) => x.key !== g.key))}
                      className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-line text-soft hover:text-[#FF8A8E]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <SectionGradesEditor
                      grades={g.grades}
                      onChange={(grades) => setSections(sections.map((x) => (x.key === g.key ? { ...x, grades } : x)))}
                    />
                  </div>
                ))}
                <Button
                  className="self-start"
                  onClick={() =>
                    setSections([
                      ...sections,
                      {
                        key: `new-${++seq}`,
                        id: null,
                        nom: "",
                        color: GRADE_PALETTE[sections.length % GRADE_PALETTE.length],
                        members: 0,
                        grades: [],
                      },
                    ])
                  }
                >
                  + Ajouter une section
                </Button>
                <span className="text-[14px] text-soft">
                  Un membre peut avoir plusieurs sections (choisies sur la fiche du perso). La page publique propose
                  un bouton pour basculer entre sections et grades.
                </span>
              </div>
            </Panel>
          )}

          {tab === "general" && (
          <Panel legend="Description">
            <MentionTextarea
              value={splitDescription(f.description).histoire}
              onChange={(v) =>
                setF({
                  ...f,
                  description: updateDescription(f.description, {
                    histoire: v,
                  }),
                })
              }
              characters={characters}
              placeholder="Histoire du groupe, changements entre les versions, QG…"
              className={`${inputCls} min-h-24 resize-y py-2.5 font-normal leading-relaxed`}
            />
            {!perVersion &&
              (f.dissous || splitDescription(f.description).dissolution) && (
              <div className="mt-3 flex flex-col gap-1">
                <span className="text-[14px] font-semibold text-[#FF8A8E]">
                  Raison de la dissolution
                </span>
                <MentionTextarea
                  value={splitDescription(f.description).dissolution}
                  onChange={(v) =>
                    setF({
                      ...f,
                      description: updateDescription(f.description, {
                        dissolution: v,
                      }),
                    })
                  }
                  characters={characters}
                  placeholder="Pourquoi le groupe a-t-il été dissous ? (affiché sur la page du groupe)"
                  className={`${inputCls} min-h-20 resize-y py-2.5 font-normal leading-relaxed`}
                />
              </div>
            )}
          </Panel>

          )}

          {tab === "versions" && perVersion && versionOptions.length > 0 && (
            <Panel
              legend="Par version"
              aside={
                <span className="text-[14px] text-soft">
                  Description et dissolution propres à chaque version
                </span>
              }
            >
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {versionOptions.map((v) => {
                    const x = f.fiches?.[v.id];
                    const on = v.id === ficheVersion;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setFicheVersion(v.id)}
                        className={cn(
                          "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[14px] font-semibold",
                          on
                            ? "border-transparent text-white"
                            : "border-[#4D3F63] bg-panel text-[#D6CBE6] hover:bg-raise",
                        )}
                        style={on ? { backgroundColor: v.color } : undefined}
                      >
                        {v.id}
                        {x?.dissous ? (
                          <span
                            title="Dissous"
                            aria-label="dissous"
                            className="h-2 w-2 rounded-full bg-[#FF8A8E]"
                          />
                        ) : x ? (
                          <span
                            title="Fiche renseignée"
                            aria-label="renseignée"
                            className="h-2 w-2 rounded-full bg-lilac"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <Field
                  label={`Description ${ficheVersion}`}
                  hint="Vide : la description générale est affichée pour cette version."
                >
                  <MentionTextarea
                    value={fiche.description}
                    onChange={(v) => setFiche({ description: v })}
                    characters={characters}
                    placeholder="Ce qui change pour le groupe pendant cette version…"
                    className={`${inputCls} min-h-24 resize-y py-2.5 font-normal leading-relaxed`}
                  />
                </Field>
                <label className="flex items-center gap-2 text-[14px] font-semibold text-[#D6CBE6]">
                  <input
                    type="checkbox"
                    checked={fiche.dissous}
                    onChange={(e) => setFiche({ dissous: e.target.checked })}
                    className="h-4 w-4"
                  />
                  Groupe dissous en {ficheVersion}
                </label>
                {fiche.dissous && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[14px] font-semibold text-[#FF8A8E]">
                      Raison de la dissolution
                    </span>
                    <MentionTextarea
                      value={fiche.raison}
                      onChange={(v) => setFiche({ raison: v })}
                      characters={characters}
                      placeholder="Pourquoi le groupe a-t-il été dissous ? (affiché sur la page du groupe, pour cette version)"
                      className={`${inputCls} min-h-20 resize-y py-2.5 font-normal leading-relaxed`}
                    />
                  </div>
                )}
                <p className="m-0 text-[14px] text-soft">
                  Le badge « Dissous » et les filtres suivent l’état de la
                  version la plus récente renseignée ici.
                </p>
              </div>
            </Panel>
          )}

          <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2.5 border-t border-line bg-[#0B0710]/95 px-1 py-3 backdrop-blur">
            {dirty && (
              <span className="text-[14px] font-semibold text-[#F0C766]">Modifications non enregistrées</span>
            )}
            <Button
              type="submit"
              variant="primary"
              disabled={pending || !dirty}
            >
              Enregistrer
            </Button>
            <Button disabled={!dirty || pending} onClick={() => setF(initial)}>
              Annuler
            </Button>
            {f.id && (
              <span className="ml-auto flex flex-wrap gap-2.5">
                <Button
                  onClick={() => setMergeOpen((o) => !o)}
                  aria-expanded={mergeOpen}
                >
                  Fusionner avec une autre organisation…
                </Button>
                <Button variant="danger" disabled={pending} onClick={remove}>
                  {confirmDelete ? "Confirmer la suppression" : "Supprimer"}
                </Button>
              </span>
            )}
          </div>

          {mergeOpen && f.id && (
            <Panel legend="Fusionner">
              <div className="flex flex-col gap-3">
                <p className="m-0 text-[14px] text-[#D6CBE6]">
                  Tous les membres de <strong>{initial.nom}</strong> passent
                  dans le groupe choisi (grades repris par nom), puis{" "}
                  {initial.nom} est supprimé.
                </p>
                <SearchSelect
                  label="Groupe cible"
                  options={others.map((o) => ({ value: o.id, label: o.nom }))}
                  value={mergeTarget}
                  onChange={setMergeTarget}
                  placeholder="Groupe cible…"
                />
                <Button
                  variant="danger"
                  className="self-start"
                  disabled={!mergeTarget || pending}
                  onClick={merge}
                >
                  Fusionner
                </Button>
              </div>
            </Panel>
          )}
        </form>

        {tab === "general" && (
        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <Panel legend="Logo">
            <ImageUpload
              label="logo du groupe"
              value={f.imageUrl}
              onChange={(v) => setF({ ...f, imageUrl: v })}
              hint="PNG ou SVG, fond transparent"
              preview="w_400,h_400,c_pad,b_transparent"
            />
          </Panel>
          {f.photoUrl !== undefined && (
            <Panel legend="Photo d’équipe">
              <ImageUpload
                label="photo d’équipe du groupe"
                value={f.photoUrl}
                onChange={(v) => setF({ ...f, photoUrl: v })}
                hint="En couverture de la page. Photo large, visages dans la moitié haute"
                preview="w_800,h_350,c_fill,g_faces"
                aspect="wide"
              />
            </Panel>
          )}
          <Panel legend="Aperçu de l’en-tête">
            {/* Même composition que la page : photo en fond, logo devant ; sinon le logo flouté. */}
            <div className="relative flex aspect-[16/9] items-end overflow-hidden rounded-md bg-ink p-3.5">
              <span aria-hidden className="absolute inset-0" style={{ background: `${f.color}18` }}>
                {(f.photoUrl || f.imageUrl) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={cloudinaryUrl(
                      (f.photoUrl || f.imageUrl)!,
                      f.photoUrl ? "w_800,c_limit,q_auto" : "w_200,h_200,c_fill",
                    )}
                    alt=""
                    className={cn(
                      "h-full w-full object-cover",
                      f.photoUrl ? "object-[50%_35%]" : "scale-125 opacity-45 blur-xl",
                    )}
                  />
                )}
                <span className="absolute inset-0 bg-linear-to-b from-ink/30 via-ink/30 to-ink" />
              </span>
              <span className="relative flex min-w-0 items-end gap-3">
                {(f.imageUrl || !f.photoUrl) && (
                  <span
                    className={cn(
                      "flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-md text-[14px] text-white",
                      f.imageUrl && "bg-black/60",
                    )}
                    style={f.imageUrl ? undefined : { background: f.color }}
                  >
                    {f.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cloudinaryUrl(f.imageUrl, "w_120,h_120,c_pad,b_transparent")}
                        alt=""
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      "LOGO"
                    )}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block text-[14px] font-bold text-white/80">
                    {GROUPE_TYPE_META[f.type].kicker}
                  </span>
                  <span className={cn(anton.className, "block truncate text-[32px] uppercase leading-tight text-white")}>
                    {f.nom || "Nom"}
                  </span>
                </span>
              </span>
            </div>
          </Panel>
        </aside>
        )}
      </div>
    </>
  );
}
