"use client";

import ImageUpload from "@/app/_composents/admin/ImageUpload";
import SearchSelect from "@/app/_composents/admin/SearchSelect";
import {
  Button,
  ButtonLink,
  ETAT_LABELS,
  Field,
  Notice,
  PageHeader,
  Panel,
  Select,
  TextInput,
} from "@/app/_composents/admin/ui";
import { MentionTextarea } from "@/app/_composents/MentionTextarea";
import {
  deleteCharacter,
  fetchSoundMeta,
  saveCharacter,
  saveCharacterLocation,
  type CharacterInput,
} from "@/lib/admin/actions/characters";
import {
  MATRICULE_OPTIONS,
  MATRICULE_TYPES,
  PARCOURS_TYPES,
} from "@/lib/groupe-types";
import { savePlayer } from "@/lib/admin/actions/players";
import { shortDate } from "@/lib/admin/format";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import type { Character, Rediffusion } from "@/lib/db";
import { PLATFORM_STYLE, detectSoundPlatform } from "@/lib/media-embed";
import { ACTEUR_LABEL, relationKind } from "@/lib/relation-kinds";
import { cn, splitDescription, updateDescription } from "@/lib/utils";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

const AdminLocationPicker = dynamic(
  () => import("@/app/_composents/admin/AdminLocationPicker"),
  { ssr: false },
);

type EtatVie = keyof typeof ETAT_LABELS;

export type EditorCharacter = {
  id: string | null;
  nom: string;
  role: "civil" | "illegal" | null;
  etatVie: EtatVie;
  description: string;
  lienReddifs: Rediffusion[];
  imageUrl: string | null;
  playerId: string | null;
  versionIds: string[];
  locationX: number | null;
  locationY: number | null;
  createdAt: string | null;
  memberships: {
    key: string;
    /** Côté de la ligne (client seulement) ; sinon déduit du type du groupe choisi. */
    kind?: "groupe" | "parcours";
    groupeId: string;
    versionId: string | null;
    gradeId: string | null;
    matricule: string;
    /** Précision affichée sous le nom dans la hiérarchie du groupe (ex. « Par intérim »). */
    note: string;
    /** Second métier actuel, en plus du dernier. */
    actuel: boolean;
    sectionIds: string[];
    /** Grade choisi dans chaque section (clé = id de section). */
    sectionGrades: Record<string, string>;
  }[];
  sounds: {
    key: string;
    titre: string;
    artiste: string;
    url: string;
    /** Persos en feat. */
    featIds: string[];
    /** Persos qui ont leur propre ligne pour le même morceau (client seulement). */
    duplicates: { id: string; nom: string }[];
  }[];
  /** Sons d'autres persos où celui-ci est en feat : lecture seule. */
  featuredOn: { id: string; titre: string; artiste: string | null; main: { id: string; nom: string } }[];
  relations: { key: string; otherId: string; type: string; inverse: string }[];
};

type Props = {
  initial: EditorCharacter;
  backHref: string;
  players: { id: string; pseudo: string }[];
  versions: { id: string; label: string; color: string }[];
  groupes: {
    id: string;
    nom: string;
    color: string | null;
    type: "GROUPE" | "ENTREPRISE" | "SERVICE_PUBLIC" | "ASSOCIATION";
    matriculeLabel: string | null;
    grades: { id: string; nom: string }[];
    sections: { id: string; nom: string; color: string | null; grades: { id: string; nom: string }[] }[];
  }[];
  characters: { id: string; nom: string; pseudo: string | null }[];
};

// Suggestions pour les libellés de relation (le champ reste libre).
const RELATION_TYPES = [
  "Père",
  "Mère",
  "Fils",
  "Fille",
  "Frère",
  "Sœur",
  "Demi-frère",
  "Demi-sœur",
  "Grand-père",
  "Grand-mère",
  "Petit-fils",
  "Petite-fille",
  "Oncle",
  "Tante",
  "Neveu",
  "Nièce",
  "Cousin",
  "Cousine",
  "Beau-père (belle-famille)",
  "Belle-mère (belle-famille)",
  "Gendre",
  "Belle-fille (belle-famille)",
  "Beau-frère",
  "Belle-sœur",
  "Mari",
  "Femme",
  "En couple avec",
  "Ex",
  "Fiancé",
  "Fiancée",
  "Meilleur ami",
  "Meilleure amie",
  "Ami",
  "Amie",
  "Ennemi",
  "Ennemie",
  "Collègue",
  "Patron",
  "Employé",
];

const KIND_LABEL: Record<string, string> = {
  parent: "Parents",
  fratrie: "Fratrie",
  enfant: "Enfants",
  couple: "Cœur",
  marie: "Cœur",
  ex: "Cœur",
  "grand-parent": "Famille élargie",
  "oncle-tante": "Famille élargie",
  cousin: "Famille élargie",
  "neveu-niece": "Famille élargie",
  "petit-enfant": "Famille élargie",
  "belle-famille": "Belle-famille",
  autre: "Autres liens",
};

let seq = 0;
const newKey = () => `new-${++seq}`;

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

function OrderButtons({
  index,
  length,
  onMove,
  label,
}: {
  index: number;
  length: number;
  onMove: (to: number) => void;
  label: string;
}) {
  return (
    <span className="flex flex-none flex-col">
      <button
        type="button"
        aria-label={`Monter ${label}`}
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
        className="flex h-4.25 w-7 items-center justify-center text-[#9AA0AA] hover:text-white disabled:opacity-30"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        aria-label={`Descendre ${label}`}
        disabled={index === length - 1}
        onClick={() => onMove(index + 1)}
        className="flex h-4.25 w-7 items-center justify-center text-[#9AA0AA] hover:text-white disabled:opacity-30"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

function RemoveButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-[#2C3038] text-[#A3A8B3] hover:border-[#5A2A2E] hover:text-[#FF8A8E]"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

export default function CharacterEditor({
  initial,
  backHref,
  players: initialPlayers,
  versions,
  groupes,
  characters,
}: Props) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [players, setPlayers] = useState(initialPlayers);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof EditorCharacter>(k: K, v: EditorCharacter[K]) =>
    setF((s) => ({ ...s, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  const groupeById = useMemo(
    () => new Map(groupes.map((g) => [g.id, g])),
    [groupes],
  );
  const versionById = useMemo(
    () => new Map(versions.map((v) => [v.id, v])),
    [versions],
  );
  const charOptions = useMemo(
    () =>
      characters
        .filter((c) => c.id !== f.id)
        .map((c) => ({ value: c.id, label: c.nom, hint: c.pseudo })),
    [characters, f.id],
  );
  const mentionChars = useMemo(
    () =>
      characters.map((c) => ({
        id: c.id,
        nom: c.nom,
        player: c.pseudo ? { pseudo: c.pseudo } : null,
      })) as unknown as Character[],
    [characters],
  );
  const firstName = f.nom.trim().split(/\s+/)[0] || "ce perso";
  // Groupes (groupes, associations) d'un côté, parcours (entreprises, services publics) de l'autre :
  // un perso peut être dans un groupe et travailler en même temps, chaque côté a son « actuel ».
  type Side = "groupe" | "parcours";
  const sideOfType = (t: string): Side =>
    (PARCOURS_TYPES as string[]).includes(t) ? "parcours" : "groupe";
  const sideOf = (m: (typeof f.memberships)[number]): Side => {
    if (m.kind) return m.kind;
    const gt = groupeById.get(m.groupeId)?.type;
    return gt ? sideOfType(gt) : "groupe";
  };
  const rowsOf = (side: Side) => f.memberships.filter((m) => sideOf(m) === side);
  // On range toujours les groupes avant le parcours : l'ordre entre les deux côtés n'a pas d'importance.
  const setSide = (side: Side, rows: typeof f.memberships) =>
    set("memberships", [
      ...(side === "groupe" ? rows : rowsOf("groupe")),
      ...(side === "parcours" ? rows : rowsOf("parcours")),
    ]);
  const current = rowsOf("parcours").at(-1) ?? rowsOf("groupe").at(-1);
  const currentGroupe = current ? groupeById.get(current.groupeId) : null;
  const currentGrade =
    current && currentGroupe
      ? currentGroupe.grades.find((g) => g.id === current.gradeId)
      : null;

  function save() {
    setMsg(null);
    const input: CharacterInput = {
      nom: f.nom,
      role: f.role,
      etatVie: f.etatVie,
      description: f.description,
      lienReddifs: f.lienReddifs,
      imageUrl: f.imageUrl,
      playerId: f.playerId,
      versionIds: f.versionIds,
      memberships: f.memberships.map((m) => ({
        groupeId: m.groupeId,
        versionId: m.versionId,
        gradeId: m.gradeId,
        matricule: m.matricule,
        note: m.note,
        actuel: m.actuel,
        sectionIds: m.sectionIds,
        sectionGrades: m.sectionGrades,
      })),
      sounds: f.sounds.map((s) => ({
        id: s.key,
        titre: s.titre,
        artiste: s.artiste,
        url: s.url,
        featIds: s.featIds,
      })),
      relations: f.relations.map((r) => ({
        otherId: r.otherId,
        type: r.type,
        inverse: r.inverse,
      })),
    };
    start(async () => {
      const r = await saveCharacter(f.id, input);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      router.push(backHref);
      router.refresh();
    });
  }

  function remove() {
    if (!f.id) return;
    if (!confirmDelete) return setConfirmDelete(true);
    start(async () => {
      const r = await deleteCharacter(f.id!);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      router.push(backHref);
      router.refresh();
    });
  }

  async function createPlayer(pseudo: string) {
    const r = await savePlayer(null, {
      pseudo,
      badges: [],
      chaines: [],
      reseaux: {},
      imageUrl: null,
    });
    if (!r.ok) return setMsg({ tone: "error", text: r.error });
    setPlayers((p) =>
      [...p, { id: r.data.id, pseudo }].sort((a, b) =>
        a.pseudo.localeCompare(b.pseudo),
      ),
    );
    set("playerId", r.data.id);
  }

  async function fillSoundMeta(key: string, url: string) {
    const s = f.sounds.find((x) => x.key === key);
    if (!url.trim() || (s && s.titre && s.artiste)) return;
    const meta = await fetchSoundMeta(url);
    setF((st) => ({
      ...st,
      sounds: st.sounds.map((x) =>
        x.key === key
          ? {
              ...x,
              titre: x.titre || meta.titre || "",
              artiste: x.artiste || meta.artiste || "",
            }
          : x,
      ),
    }));
  }

  function membershipsPanel(side: Side) {
    const rows = rowsOf(side);
    const isParcours = side === "parcours";
    return (
      <Panel
        legend={isParcours ? "Parcours" : "Groupes"}
        aside={
          <span className="text-[12px] text-[#9AA0AA]">
            {isParcours
              ? "Entreprises et services publics, par version ; le dernier est l’actuel, un second peut l’être aussi"
              : "Groupes et associations, par version ; le dernier est l’actuel"}
          </span>
        }
      >
        <div className="flex flex-col gap-2">
          {rows.length === 0 && (
            <p className="m-0 text-[13px] text-[#9AA0AA]">
              {isParcours ? "Aucun métier." : "Aucun groupe."}
            </p>
          )}
          {rows.map((m, i) => {
            const g = groupeById.get(m.groupeId);
            const last = i === rows.length - 1;
            const update = (patch: Partial<typeof m>) =>
              setSide(
                side,
                rows.map((x) => (x.key === m.key ? { ...x, ...patch } : x)),
              );
            return (
              <div
                key={m.key}
                className="flex flex-col gap-2 rounded-lg border border-[#23262D] bg-[#0B0C0F] p-2"
              >
                {/* Étage 1 : ordre, version, groupe ; « actuel » et retrait calés à droite. */}
                <div className="flex items-center gap-2">
                  <OrderButtons
                    index={i}
                    length={rows.length}
                    label={g?.nom ?? (isParcours ? "ce métier" : "ce groupe")}
                    onMove={(to) => setSide(side, move(rows, i, to))}
                  />
                  <Select
                    aria-label="Version"
                    value={m.versionId ?? ""}
                    onChange={(e) => update({ versionId: e.target.value || null })}
                    className="w-18 flex-none px-2 font-bold"
                    style={{
                      color: m.versionId
                        ? versionById.get(m.versionId)?.color
                        : undefined,
                    }}
                  >
                    <option value="">—</option>
                    {versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id}
                      </option>
                    ))}
                  </Select>
                  <SearchSelect
                    label={isParcours ? "Entreprise / service public" : "Groupe"}
                    className="min-w-0 flex-1"
                    options={groupes
                      .filter((x) => sideOfType(x.type) === side)
                      .map((x) => ({
                        value: x.id,
                        label: x.nom,
                      }))}
                    value={m.groupeId || null}
                    allowClear={false}
                    onChange={(v) => update({ groupeId: v ?? "", gradeId: null, sectionIds: [], sectionGrades: {} })}
                    placeholder={isParcours ? "Entreprise ou service public…" : "Groupe…"}
                  />
                  {last && (
                    <span className="rounded-full bg-[#11281C] px-2 py-px text-[11px] font-bold text-[#6EE7A0]">
                      actuel
                    </span>
                  )}
                  {/* Second métier en même temps que le dernier : un seul à la fois. */}
                  {isParcours && !last && (
                    <button
                      type="button"
                      aria-pressed={m.actuel}
                      title={m.actuel ? "Ne plus afficher comme métier actuel" : "Afficher aussi comme métier actuel"}
                      onClick={() =>
                        setSide(
                          side,
                          rows.map((x) => ({ ...x, actuel: x.key === m.key && !m.actuel })),
                        )
                      }
                      className={`flex-none rounded-full border px-2 py-px text-[11px] font-bold ${
                        m.actuel
                          ? "border-[#11281C] bg-[#11281C] text-[#6EE7A0]"
                          : "border-dashed border-[#3A3E47] text-[#9AA0AA] hover:text-white"
                      }`}
                    >
                      {m.actuel ? "actuel" : "+ actuel"}
                    </button>
                  )}
                  <RemoveButton
                    label={`Retirer ${g?.nom ?? (isParcours ? "ce métier" : "ce groupe")}`}
                    onClick={() => setSide(side, rows.filter((x) => x.key !== m.key))}
                  />
                </div>
                {/* Étage 2 : grade et numéro. */}
                {(() => {
                  const showGrade = !!g && (g.grades.length > 0 || !!m.gradeId);
                  // Sans libellé de numéro, le champ n'a pas lieu d'être (sauf s'il contient déjà une valeur).
                  const showMatricule =
                    !!g && MATRICULE_TYPES.includes(g.type) && (!!g.matriculeLabel?.trim() || !!m.matricule);
                  if (!showGrade && !showMatricule) return null;
                  return (
                <div className="flex flex-wrap items-center gap-2">
                  {showGrade && (
                  <Select
                    aria-label="Grade"
                    value={m.gradeId ?? ""}
                    onChange={(e) => update({ gradeId: e.target.value || null })}
                    className="w-37.5 flex-none"
                    disabled={!g || g.grades.length === 0}
                  >
                    <option value="">
                      {g && g.grades.length === 0 ? "Aucun grade" : "—"}
                    </option>
                    {g?.grades.map((gr) => (
                      <option key={gr.id} value={gr.id}>
                        {gr.nom}
                      </option>
                    ))}
                  </Select>
                  )}
                  {showMatricule && g &&
                    (MATRICULE_OPTIONS[g.type] ? (
                      <Select
                        aria-label={g.matriculeLabel || "Valeur"}
                        value={m.matricule}
                        onChange={(e) => update({ matricule: e.target.value })}
                        className="w-40 flex-none"
                      >
                        <option value="">{g.matriculeLabel || "Valeur"} : —</option>
                        {[
                          ...MATRICULE_OPTIONS[g.type]!,
                          // Une ancienne valeur libre reste sélectionnable pour ne pas être perdue à l'enregistrement.
                          ...(m.matricule &&
                          !MATRICULE_OPTIONS[g.type]!.includes(m.matricule)
                            ? [m.matricule]
                            : []),
                        ].map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <TextInput
                        aria-label={g.matriculeLabel || "Matricule"}
                        placeholder={g.matriculeLabel || "Valeur"}
                        value={m.matricule}
                        onChange={(e) => update({ matricule: e.target.value })}
                        className="w-40 flex-none"
                      />
                    ))}
                </div>
                  );
                })()}
                {/* Étage 3 : sections du service public (plusieurs possibles). */}
                {g && g.type === "SERVICE_PUBLIC" && g.sections.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12px] text-[#9AA0AA]">Sections :</span>
                    {g.sections.map((sc) => {
                      const on = m.sectionIds.includes(sc.id);
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            update({
                              sectionIds: on
                                ? m.sectionIds.filter((x) => x !== sc.id)
                                : [...m.sectionIds, sc.id],
                              sectionGrades: on
                                ? Object.fromEntries(Object.entries(m.sectionGrades).filter(([k]) => k !== sc.id))
                                : m.sectionGrades,
                            })
                          }
                          className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${
                            on ? "text-[#0B0C0F]" : "border-[#2C3038] text-[#A3A8B3] hover:text-white"
                          }`}
                          style={on ? { background: sc.color ?? "#9AA0AA", borderColor: sc.color ?? "#9AA0AA" } : undefined}
                        >
                          {sc.nom}
                        </button>
                      );
                    })}
                  </div>
                )}
                {/* Grade dans chaque section choisie (si la section en a). */}
                {g &&
                  g.type === "SERVICE_PUBLIC" &&
                  g.sections
                    .filter((sc) => m.sectionIds.includes(sc.id) && sc.grades.length > 0)
                    .map((sc) => (
                      <div key={sc.id} className="flex flex-wrap items-center gap-2">
                        <span className="w-24 flex-none truncate text-[12px] text-[#9AA0AA]">{sc.nom}</span>
                        <Select
                          aria-label={`Grade dans ${sc.nom}`}
                          value={m.sectionGrades[sc.id] ?? ""}
                          onChange={(e) => {
                            const next = { ...m.sectionGrades };
                            if (e.target.value) next[sc.id] = e.target.value;
                            else delete next[sc.id];
                            update({ sectionGrades: next });
                          }}
                          className="w-44 flex-none"
                        >
                          <option value="">Grade : —</option>
                          {sc.grades.map((gr) => (
                            <option key={gr.id} value={gr.id}>
                              {gr.nom}
                            </option>
                          ))}
                        </Select>
                      </div>
                    ))}
                {g &&
                  g.type === "SERVICE_PUBLIC" &&
                  g.sections.some((sc) => m.sectionIds.includes(sc.id) && sc.grades.length === 0) && (
                    <span className="text-[12px] text-[#9AA0AA]">
                      Aucun grade défini pour{" "}
                      {g.sections
                        .filter((sc) => m.sectionIds.includes(sc.id) && sc.grades.length === 0)
                        .map((sc) => sc.nom)
                        .join(", ")}{" "}
                      : ajoute-en dans l’éditeur du service (panneau Sections).
                    </span>
                  )}
                {/* Étage 4 : précision libre, affichée sous le nom dans la hiérarchie du groupe. */}
                {g && (
                  <TextInput
                    aria-label="Note dans la hiérarchie"
                    placeholder="Note (facultatif) : par intérim, responsable des urgences…"
                    maxLength={80}
                    value={m.note}
                    onChange={(e) => update({ note: e.target.value })}
                    className="w-full"
                  />
                )}
              </div>
            );
          })}
          <Button
            className="self-start"
            onClick={() =>
              setSide(side, [
                ...rows,
                {
                  key: newKey(),
                  kind: side,
                  groupeId: "",
                  versionId: f.versionIds.at(-1) ?? null,
                  gradeId: null,
                  matricule: "",
                  note: "",
                  actuel: false,
                  sectionIds: [],
                  sectionGrades: {},
                },
              ])
            }
          >
            {isParcours ? "+ Ajouter au parcours" : "+ Ajouter un groupe"}
          </Button>
          <span className="text-[12px] text-[#9AA0AA]">
            Les grades proposés sont ceux définis dans la fiche du groupe.
          </span>
        </div>
      </Panel>
    );
  }

  const actions = (
    <>
      {f.id && (
        <ButtonLink href={`/personnages/${f.id}`} target="_blank">
          Voir sur le site ↗
        </ButtonLink>
      )}
      <Button variant="primary" disabled={pending || !dirty} onClick={save}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </>
  );

  return (
    <>
      <PageHeader
        back={{ href: backHref, label: "Personnages" }}
        title={f.nom || "Nouveau personnage"}
        meta={
          f.createdAt
            ? `Créé le ${shortDate(f.createdAt)}`
            : "Pas encore enregistré"
        }
        actions={actions}
      />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      <div className="flex flex-wrap items-start gap-5">
        <form
          className="flex min-w-0 flex-[999_1_560px] flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {/* Identité */}
          <Panel legend="Identité">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label="Nom complet">
                <TextInput
                  value={f.nom}
                  onChange={(e) => set("nom", e.target.value)}
                  required
                />
              </Field>
              <Field label="Joueur">
                <SearchSelect
                  label="Joueur"
                  options={players.map((p) => ({
                    value: p.id,
                    label: p.pseudo,
                  }))}
                  value={f.playerId}
                  onChange={(v) => set("playerId", v)}
                  placeholder="Choisir un joueur…"
                  onCreate={createPlayer}
                  createLabel={(t) => `+ Créer le joueur « ${t} »`}
                />
              </Field>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span
                  id="cversions"
                  className="text-[13px] font-semibold text-[#C4C7CF]"
                >
                  Versions
                </span>
                <div
                  role="group"
                  aria-labelledby="cversions"
                  className="flex flex-wrap gap-2"
                >
                  {versions.map((v) => {
                    const on = f.versionIds.includes(v.id);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={on}
                        title={v.label}
                        onClick={() =>
                          set(
                            "versionIds",
                            on
                              ? f.versionIds.filter((x) => x !== v.id)
                              : [...f.versionIds, v.id],
                          )
                        }
                        className="min-h-9 rounded-full border px-3.5 text-[13px] font-bold"
                        style={
                          on
                            ? {
                                background: v.color,
                                borderColor: v.color,
                                color: "#121212",
                              }
                            : { borderColor: "#3A3E47", color: "#C4C7CF" }
                        }
                      >
                        {v.id}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[12px] text-[#9AA0AA]">
                  Coche toutes les versions où le perso apparaît.
                </span>
              </div>
              <Field label="Rôle">
                <Select
                  value={f.role ?? ""}
                  onChange={(e) =>
                    set(
                      "role",
                      (e.target.value || null) as EditorCharacter["role"],
                    )
                  }
                >
                  <option value="">—</option>
                  <option value="civil">Civil</option>
                  <option value="illegal">Illégal</option>
                </Select>
              </Field>
              <Field label="État">
                <Select
                  value={f.etatVie}
                  onChange={(e) => set("etatVie", e.target.value as EtatVie)}
                >
                  {Object.entries(ETAT_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Panel>

          {/* Groupes puis parcours, l'un au-dessus de l'autre. */}
          {membershipsPanel("groupe")}
          {membershipsPanel("parcours")}

          {/* Description */}
          <Panel legend="Description">
            <MentionTextarea
              value={splitDescription(f.description).histoire}
              onChange={(v) =>
                set("description", updateDescription(f.description, { histoire: v }))
              }
              characters={mentionChars}
              placeholder="Parcours, anecdotes… Tape @ pour lier un perso."
              className="min-h-36 w-full rounded-lg border border-[#3A3E47] bg-[#0B0C0F] px-3 py-2.5 text-[14px] leading-relaxed text-[#ECECEE]"
            />
            {(f.etatVie === "PRISON" ||
              splitDescription(f.description).prison) && (
              <div className="mt-3 flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-[#8AB4FF]">
                  Motif de l&apos;incarcération
                </span>
                <MentionTextarea
                  value={splitDescription(f.description).prison}
                  onChange={(v) =>
                    set("description", updateDescription(f.description, { prison: v }))
                  }
                  characters={mentionChars}
                  placeholder="Pourquoi le personnage est-il en prison ? (affiché à la fin de l'Histoire)"
                  className="min-h-20 w-full rounded-lg border border-[#2A3A5E] bg-[#0B0C0F] px-3 py-2.5 text-[14px] leading-relaxed text-[#ECECEE]"
                />
              </div>
            )}
            {(f.etatVie === "MORT" || splitDescription(f.description).mort) && (
              <div className="mt-3 flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-[#FF8A8E]">
                  Cause de la mort
                </span>
                <MentionTextarea
                  value={splitDescription(f.description).mort}
                  onChange={(v) =>
                    set("description", updateDescription(f.description, { mort: v }))
                  }
                  characters={mentionChars}
                  placeholder="Comment le personnage est-il mort ? (affiché à la fin de l'Histoire)"
                  className="min-h-20 w-full rounded-lg border border-[#5A2A2D] bg-[#0B0C0F] px-3 py-2.5 text-[14px] leading-relaxed text-[#ECECEE]"
                />
              </div>
            )}
          </Panel>

          {/* Relations */}
          <Panel legend="Relations">
            <datalist id="relation-types">
              {RELATION_TYPES.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <div className="flex flex-col gap-2">
              {f.relations.filter((r) => r.type !== ACTEUR_LABEL).length === 0 && (
                <p className="m-0 text-[13px] text-[#9AA0AA]">
                  Aucune relation.
                </p>
              )}
              {f.relations.filter((r) => r.type !== ACTEUR_LABEL).map((r) => {
                const update = (patch: Partial<typeof r>) =>
                  set(
                    "relations",
                    f.relations.map((x) =>
                      x.key === r.key ? { ...x, ...patch } : x,
                    ),
                  );
                const other = characters.find((c) => c.id === r.otherId);
                return (
                  <div
                    key={r.key}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-[#23262D] bg-[#0B0C0F] p-2"
                  >
                    <SearchSelect
                      label="Perso lié"
                      className="min-w-45 flex-[1_1_200px]"
                      options={charOptions}
                      value={r.otherId || null}
                      allowClear={false}
                      onChange={(v) => update({ otherId: v ?? "" })}
                      placeholder="Perso…"
                    />
                    <label className="flex flex-[1_1_150px] flex-col gap-0.5 text-[11px] text-[#9AA0AA]">
                      Pour {firstName},{" "}
                      {other ? other.nom.split(/\s+/)[0] : "il/elle"} est…
                      <TextInput
                        list="relation-types"
                        value={r.type}
                        onChange={(e) => update({ type: e.target.value })}
                        placeholder="Père, Ex…"
                      />
                    </label>
                    <label className="flex flex-[1_1_150px] flex-col gap-0.5 text-[11px] text-[#9AA0AA]">
                      … et {firstName} est pour lui/elle
                      <TextInput
                        list="relation-types"
                        value={r.inverse}
                        onChange={(e) => update({ inverse: e.target.value })}
                        placeholder="Fille, Ex…"
                      />
                    </label>
                    <span className="w-27.5 flex-none text-[11px] text-[#9AA0AA]">
                      {r.type ? `→ ${KIND_LABEL[relationKind(r.type)]}` : ""}
                    </span>
                    <RemoveButton
                      label={`Retirer la relation${other ? ` avec ${other.nom}` : ""}`}
                      onClick={() =>
                        set(
                          "relations",
                          f.relations.filter((x) => x.key !== r.key),
                        )
                      }
                    />
                  </div>
                );
              })}
              <Button
                className="self-start"
                onClick={() =>
                  set("relations", [
                    ...f.relations,
                    { key: newKey(), otherId: "", type: "", inverse: "" },
                  ])
                }
              >
                + Ajouter une relation
              </Button>
              <span className="text-[12px] text-[#9AA0AA]">
                Le libellé place le perso dans l’arbre de la fiche (parents,
                fratrie, cœur) ou dans « Famille élargie ».
              </span>
            </div>
          </Panel>

          {/* Autres acteurs */}
          <Panel legend="Autres acteurs">
            <div className="flex flex-col gap-2">
              {f.relations
                .filter((r) => r.type === ACTEUR_LABEL)
                .map((r) => (
                  <div
                    key={r.key}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-[#23262D] bg-[#0B0C0F] p-2"
                  >
                    <SearchSelect
                      label="Autre fiche du même personnage"
                      className="min-w-45 flex-[1_1_200px]"
                      options={charOptions}
                      value={r.otherId || null}
                      allowClear={false}
                      onChange={(v) =>
                        set(
                          "relations",
                          f.relations.map((x) =>
                            x.key === r.key ? { ...x, otherId: v ?? "" } : x,
                          ),
                        )
                      }
                      placeholder="Fiche…"
                    />
                    <RemoveButton
                      label="Retirer ce lien d'acteur"
                      onClick={() =>
                        set(
                          "relations",
                          f.relations.filter((x) => x.key !== r.key),
                        )
                      }
                    />
                  </div>
                ))}
              <Button
                className="self-start"
                onClick={() =>
                  set("relations", [
                    ...f.relations,
                    {
                      key: newKey(),
                      otherId: "",
                      type: ACTEUR_LABEL,
                      inverse: ACTEUR_LABEL,
                    },
                  ])
                }
              >
                + Ajouter un autre acteur
              </Button>
              <span className="text-[12px] text-[#9AA0AA]">
                Relie cette fiche à une autre fiche du même personnage jouée
                par un autre joueur : un sélecteur « Joué par » apparaît sur les
                deux fiches, et la liste n&apos;affiche qu&apos;une carte.
              </span>
            </div>
          </Panel>

          {/* Médias */}
          <Panel legend="Médias">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-[#C4C7CF]">
                  Rediffusions (dans l&apos;ordre de visionnage)
                </span>
                {f.lienReddifs.map((r, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-[#23262D] bg-[#0B0C0F] p-2"
                  >
                    <OrderButtons
                      index={i}
                      length={f.lienReddifs.length}
                      label={r.titre || `le lien ${i + 1}`}
                      onMove={(to) => set("lienReddifs", move(f.lienReddifs, i, to))}
                    />
                    <TextInput
                      type="url"
                      aria-label={`Lien de rediffusion ${i + 1}`}
                      value={r.url}
                      onChange={(e) =>
                        set(
                          "lienReddifs",
                          f.lienReddifs.map((x, j) =>
                            j === i ? { ...x, url: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder="https://www.youtube.com/playlist?list=…"
                      className="min-w-50 flex-[2_1_240px]"
                    />
                    <TextInput
                      aria-label={`Titre du lien ${i + 1}`}
                      value={r.titre ?? ""}
                      onChange={(e) =>
                        set(
                          "lienReddifs",
                          f.lienReddifs.map((x, j) =>
                            j === i ? { ...x, titre: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder={`Titre (facultatif, ex. « Partie ${i + 1} »)`}
                      className="min-w-35 flex-[1_1_180px]"
                    />
                    <RemoveButton
                      label={`Retirer le lien ${i + 1}`}
                      onClick={() =>
                        set(
                          "lienReddifs",
                          f.lienReddifs.filter((_, j) => j !== i),
                        )
                      }
                    />
                  </div>
                ))}
                <Button
                  className="self-start"
                  onClick={() =>
                    set("lienReddifs", [...f.lienReddifs, { url: "", titre: null }])
                  }
                >
                  + Ajouter un lien de rediffusion
                </Button>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-[#C4C7CF]">
                  Sons du perso
                </span>
                {f.sounds.map((s, i) => {
                  const update = (patch: Partial<typeof s>) =>
                    set(
                      "sounds",
                      f.sounds.map((x) =>
                        x.key === s.key ? { ...x, ...patch } : x,
                      ),
                    );
                  const pf = PLATFORM_STYLE[detectSoundPlatform(s.url)];
                  return (
                    <div
                      key={s.key}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-[#23262D] bg-[#0B0C0F] p-2"
                    >
                      <OrderButtons
                        index={i}
                        length={f.sounds.length}
                        label={s.titre || "ce son"}
                        onMove={(to) => set("sounds", move(f.sounds, i, to))}
                      />
                      <TextInput
                        aria-label="Lien du son"
                        type="url"
                        placeholder="Lien YouTube, SoundCloud, Spotify…"
                        value={s.url}
                        onChange={(e) => update({ url: e.target.value })}
                        onBlur={(e) => fillSoundMeta(s.key, e.target.value)}
                        className="min-w-50 flex-[2_1_240px]"
                      />
                      <TextInput
                        aria-label="Titre"
                        placeholder="Titre"
                        value={s.titre}
                        onChange={(e) => update({ titre: e.target.value })}
                        className="min-w-35 flex-[1_1_160px]"
                      />
                      <TextInput
                        aria-label="Artiste"
                        placeholder="Artiste"
                        value={s.artiste}
                        onChange={(e) => update({ artiste: e.target.value })}
                        className="min-w-30 flex-[1_1_140px]"
                      />
                      {s.url && (
                        <span
                          className="flex-none rounded px-2 py-0.5 text-[11px] font-extrabold"
                          style={{ background: pf.bg, color: pf.fg }}
                        >
                          {pf.label}
                        </span>
                      )}
                      <RemoveButton
                        label={`Retirer ${s.titre || "ce son"}`}
                        onClick={() =>
                          set(
                            "sounds",
                            f.sounds.filter((x) => x.key !== s.key),
                          )
                        }
                      />
                      <div className="flex w-full flex-wrap items-center gap-1.5 pl-8">
                        <span className="text-[12px] text-[#9AA0AA]">En feat</span>
                        {s.featIds.map((id) => {
                          const nom = characters.find((c) => c.id === id)?.nom ?? "Perso";
                          return (
                            <span
                              key={id}
                              className="flex items-center rounded-full border border-[#3A3E47] pl-2.5 text-[12px] font-semibold text-[#ECECEE]"
                            >
                              {nom}
                              <button
                                type="button"
                                aria-label={`Retirer ${nom} de ${s.titre || "ce son"}`}
                                onClick={() => update({ featIds: s.featIds.filter((x) => x !== id) })}
                                className="flex h-7 w-7 items-center justify-center text-[#9AA0AA] hover:text-white"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          );
                        })}
                        <SearchSelect
                          label="Ajouter un perso à ce son"
                          className="min-w-45 max-w-70 flex-1"
                          options={charOptions.filter((o) => !s.featIds.includes(o.value))}
                          value={null}
                          allowClear={false}
                          onChange={(v) => v && update({ featIds: [...s.featIds, v] })}
                          placeholder="+ Ajouter un perso…"
                        />
                        {s.duplicates
                          .filter((d) => !s.featIds.includes(d.id))
                          .map((d) => (
                            <span key={d.id} className="flex w-full flex-wrap items-center gap-1.5 text-[12px] text-[#F2C46D]">
                              Ce son est aussi enregistré à part sur la fiche de {d.nom}.
                              <button
                                type="button"
                                onClick={() => update({ featIds: [...s.featIds, d.id] })}
                                className="font-semibold text-[#8AB4FF] underline"
                              >
                                Le passer en feat
                              </button>
                            </span>
                          ))}
                      </div>
                    </div>
                  );
                })}
                <Button
                  className="self-start"
                  onClick={() =>
                    set("sounds", [
                      ...f.sounds,
                      { key: newKey(), titre: "", artiste: "", url: "", featIds: [], duplicates: [] },
                    ])
                  }
                >
                  + Ajouter un son
                </Button>
                <span className="text-[12px] text-[#9AA0AA]">
                  Colle le lien : le titre et l’artiste sont récupérés
                  automatiquement quand c’est possible. Le son
                  s’affiche aussi sur la fiche des persos en feat, et ne se
                  modifie qu’ici. Si un perso en feat avait déjà ce son sur sa
                  fiche, son doublon est supprimé.
                </span>
                {f.featuredOn.length > 0 && (
                  <div className="flex flex-col gap-1.5 rounded-lg border border-dashed border-[#3A3E47] p-3">
                    <span className="text-[13px] font-semibold text-[#C4C7CF]">
                      En feat sur (modifiable sur la fiche du perso principal)
                    </span>
                    {f.featuredOn.map((s) => (
                      <span key={s.id} className="text-[13px] text-[#9AA0AA]">
                        <span className="font-semibold text-[#ECECEE]">{s.titre}</span>
                        {s.artiste && ` · ${s.artiste}`} ·{" "}
                        <Link href={`/admin/characters/${s.main.id}`} className="text-[#8AB4FF] hover:underline">
                          Fiche de {s.main.nom}
                        </Link>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Panel>

          <div className="flex flex-wrap items-center gap-2.5">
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
              <Button
                variant="danger"
                className="ml-auto"
                disabled={pending}
                onClick={remove}
              >
                {confirmDelete
                  ? "Confirmer la suppression"
                  : "Supprimer la fiche"}
              </Button>
            )}
          </div>
        </form>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <Panel legend="Image">
            <ImageUpload
              label="image du perso"
              value={f.imageUrl}
              onChange={(v) => set("imageUrl", v)}
              hint="Recadrage auto sur le visage"
              preview="w_600,h_800,c_fill,g_face"
              aspect="portrait"
            />
          </Panel>

          <Panel legend="Lieu sur la carte">
            {f.id ? (
              <AdminLocationPicker
                characterId={f.id}
                characterName={f.nom}
                initialX={f.locationX}
                initialY={f.locationY}
                imageUrl={f.imageUrl}
                onSave={async (x, y) => {
                  const r = await saveCharacterLocation(f.id!, x, y);
                  if (!r.ok) throw new Error(r.error);
                }}
                onClear={async () => {
                  const r = await saveCharacterLocation(f.id!, null, null);
                  if (!r.ok) throw new Error(r.error);
                }}
              />
            ) : (
              <p className="m-0 text-[13px] text-[#9AA0AA]">
                Enregistre la fiche pour placer le perso sur la carte.
              </p>
            )}
          </Panel>

          <Panel legend="Aperçu dans la liste">
            <div
              className={cn(
                "relative flex h-62.5 w-45 flex-col justify-end overflow-hidden rounded-[10px] border border-[#23262D]",
                f.etatVie === "MORT" ? "bg-[#141416]" : "bg-[#1A1C21]",
              )}
            >
              {f.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cloudinaryUrl(f.imageUrl, "w_360,h_500,c_fill,g_face")}
                  alt=""
                  className={cn(
                    "absolute inset-0 h-full w-full object-cover",
                    f.etatVie === "MORT" && "grayscale",
                  )}
                />
              ) : (
                <span className="absolute inset-x-0 top-23.75 text-center text-[28px] font-bold text-[#3A3E47]">
                  {initials(f.nom || "?")}
                </span>
              )}
              <span className="absolute left-2.5 right-2.5 top-2.5 flex flex-wrap gap-1">
                {f.versionIds.map((v) => (
                  <span
                    key={v}
                    className="rounded px-1.5 py-px text-[11px] font-bold text-[#121212]"
                    style={{ background: versionById.get(v)?.color }}
                  >
                    {v}
                  </span>
                ))}
              </span>
              <span className="relative flex flex-col bg-linear-to-t from-[#0E0F12] from-45% to-transparent p-3">
                <span className="text-[17px] font-bold uppercase leading-tight">
                  {f.nom || "Nom"}
                </span>
                <span className="text-[12px] text-[#C4C7CF]">
                  {currentGroupe
                    ? [currentGrade?.nom, currentGroupe.nom]
                        .filter(Boolean)
                        .join(" · ")
                    : "—"}
                </span>
              </span>
            </div>
          </Panel>
        </aside>
      </div>
    </>
  );
}
