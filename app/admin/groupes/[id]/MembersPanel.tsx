"use client";

import { Button, ETAT_LABELS, Notice, Panel, Select, TextInput } from "@/app/_composents/admin/ui";
import { FilterSearch } from "@/app/_composents/v3/filters";
import { Portrait } from "@/app/_composents/v3/ui";
import {
  addGroupeMember,
  removeGroupeMember,
  updateGroupeMember,
  type MemberSection,
} from "@/lib/admin/actions/groupe-membres";
import { textOn } from "@/lib/color";
import { MATRICULE_TYPES, type GroupeType } from "@/lib/groupe-types";
import { cn, matchesSearch } from "@/lib/utils";
import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type MemberRow = {
  id: string;
  characterId: string;
  nom: string;
  imageUrl: string | null;
  joueur: string | null;
  etatVie: keyof typeof ETAT_LABELS;
  /** Parti dans un autre groupe depuis. */
  left: boolean;
  versionId: string | null;
  gradeId: string | null;
  matricule: string;
  note: string;
  sections: MemberSection[];
};
export type Candidate = { id: string; nom: string; imageUrl: string | null; joueur: string | null; groupe: string | null };
type Grade = { id: string; nom: string; color: string | null };
type Section = Grade & { grades: { id: string; nom: string }[] };

const NONE = "";
const SHOWN = 8;

/** Liste des membres d'une version, rangés par grade, et ajout depuis la même page. */
export default function MembersPanel({
  groupeId,
  type,
  color,
  members,
  grades,
  sections,
  versions,
  candidates,
  defaultVersion,
}: {
  groupeId: string;
  type: GroupeType;
  color: string;
  members: MemberRow[];
  grades: Grade[];
  sections: Section[];
  versions: { id: string; color: string }[];
  candidates: Candidate[];
  defaultVersion: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(members);
  const [version, setVersion] = useState(defaultVersion);
  const [query, setQuery] = useState("");
  const [addAs, setAddAs] = useState(grades.at(-1)?.id ?? NONE);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const hasMatricule = MATRICULE_TYPES.includes(type);
  const inVersion = rows.filter((m) => (m.versionId ?? NONE) === version);
  const active = inVersion.filter((m) => m.etatVie === "EN_VIE" && !m.left);
  const former = inVersion.filter((m) => m.etatVie !== "EN_VIE" || m.left);
  const withoutVersion = rows.some((m) => !m.versionId);

  const ranks = [
    ...grades.map((g) => ({ ...g, people: active.filter((m) => m.gradeId === g.id) })),
    {
      id: NONE,
      nom: grades.length ? "Sans grade" : "Membres",
      color: null,
      people: active.filter((m) => !grades.some((g) => g.id === m.gradeId)),
    },
  ].filter((r) => r.people.length);

  const here = new Set(active.map((m) => m.characterId));
  const found = candidates.filter((c) => !here.has(c.id) && (matchesSearch(c.nom, query) || matchesSearch(c.joueur, query)));

  /** Applique tout de suite à l'écran, puis enregistre ; revient en arrière si l'enregistrement échoue. */
  async function change(m: MemberRow, patch: Partial<Pick<MemberRow, "gradeId" | "matricule" | "note" | "sections">>, done: string) {
    const previous = rows;
    setRows((r) => r.map((x) => (x.id === m.id ? { ...x, ...patch } : x)));
    setBusy(m.id);
    const res = await updateGroupeMember(m.id, patch);
    setBusy(null);
    if (!res.ok) {
      setRows(previous);
      return setMsg({ tone: "error", text: res.error });
    }
    setMsg({ tone: "ok", text: done });
    router.refresh();
  }

  async function add(c: Candidate, gradeId: string | null) {
    setBusy(c.id);
    const res = await addGroupeMember(groupeId, { characterId: c.id, versionId: version, gradeId });
    setBusy(null);
    if (!res.ok) return setMsg({ tone: "error", text: res.error });
    const known = rows.find((m) => m.characterId === c.id);
    setRows((r) => [
      // Revenu dans le groupe : ses anciens passages ne comptent plus comme un départ.
      ...r.map((m) => (m.characterId === c.id ? { ...m, left: false } : m)),
      {
        id: res.data.id,
        characterId: c.id,
        nom: c.nom,
        imageUrl: c.imageUrl,
        joueur: c.joueur,
        etatVie: known?.etatVie ?? "EN_VIE",
        left: false,
        versionId: version,
        gradeId,
        matricule: "",
        note: "",
        sections: [],
      },
    ]);
    setMsg({ tone: "ok", text: `${c.nom} est dans le groupe en ${version}.` });
    router.refresh();
  }

  async function remove(m: MemberRow) {
    if (confirm !== m.id) return setConfirm(m.id);
    setConfirm(null);
    setBusy(m.id);
    const res = await removeGroupeMember(m.id);
    setBusy(null);
    if (!res.ok) return setMsg({ tone: "error", text: res.error });
    setRows((r) => r.filter((x) => x.id !== m.id));
    setMsg({ tone: "ok", text: `${m.nom} n'est plus dans le groupe${m.versionId ? ` en ${m.versionId}` : ""}.` });
    router.refresh();
  }

  const face = (m: { nom: string; imageUrl: string | null }, size = 46, gray = false) => (
    <Portrait nom={m.nom} imageUrl={m.imageUrl} color={color} size={size} gray={gray} className="rounded-sm" />
  );

  return (
    <div className="flex flex-col gap-4">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div className="flex flex-wrap items-start gap-4">
        <Panel
          className="min-w-0 flex-[999_1_560px]"
          legend={`${active.length} membre${active.length > 1 ? "s" : ""}${version ? ` en ${version}` : " sans version"}`}
          aside={
            <div role="group" aria-label="Version" className="flex flex-wrap justify-end gap-1.5">
              {[...versions].reverse().map((v) => {
                const on = v.id === version;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setVersion(v.id)}
                    className="min-h-11 cursor-pointer rounded-md bg-deep px-3 font-display text-[19px]"
                    style={on ? { background: v.color, color: textOn(v.color) } : { color: v.color }}
                  >
                    {v.id}
                  </button>
                );
              })}
              {withoutVersion && (
                <button
                  type="button"
                  aria-pressed={version === NONE}
                  onClick={() => setVersion(NONE)}
                  className={cn("min-h-11 cursor-pointer rounded-md px-3 text-[15px] font-bold", version === NONE ? "bg-foreground text-ink" : "bg-deep")}
                >
                  Sans version
                </button>
              )}
            </div>
          }
        >
          <div className="flex flex-col gap-5">
            {inVersion.length === 0 && (
              <p className="m-0 text-[16px] text-soft">Personne pour l&apos;instant. Ajoute un membre avec la recherche.</p>
            )}
            {ranks.map((r) => (
              <section key={r.id || "sans"} aria-label={r.nom} className="flex flex-col gap-2">
                <h3 className="m-0 flex items-center gap-2.5 font-serif text-[17px] font-bold">
                  <span aria-hidden className="h-4 w-4 rounded-xs" style={{ background: r.color || "#B9ABCF" }} />
                  {r.nom}
                  <span className="text-[15px] font-normal text-soft">
                    {r.people.length} membre{r.people.length > 1 ? "s" : ""}
                  </span>
                </h3>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {r.people.map((m) => (
                    <li key={m.id} className={cn("flex flex-col gap-2.5 rounded-md bg-deep p-3", busy === m.id && "opacity-60")}>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {face(m)}
                        <div className="flex min-w-0 flex-[1_1_150px] flex-col">
                          <Link href={`/admin/characters/${m.characterId}`} className="truncate text-[16px] font-bold hover:underline">
                            {m.nom}
                          </Link>
                          <span className="truncate text-[15px] text-soft">{m.joueur ? `joué par ${m.joueur}` : "sans joueur"}</span>
                        </div>
                        {hasMatricule && (
                          <Typed
                            key={`m-${m.matricule}`}
                            label={`Matricule de ${m.nom}`}
                            placeholder="Matricule"
                            value={m.matricule}
                            className="w-28"
                            onSave={(matricule) => change(m, { matricule }, `Matricule de ${m.nom} enregistré.`)}
                          />
                        )}
                        <Typed
                          key={`n-${m.note}`}
                          label={`Précision sur ${m.nom}`}
                          placeholder="Précision"
                          value={m.note}
                          className="w-36"
                          onSave={(note) => change(m, { note }, `Précision sur ${m.nom} enregistrée.`)}
                        />
                        <Select
                          aria-label={`Grade de ${m.nom}`}
                          value={m.gradeId ?? NONE}
                          onChange={(e) => {
                            const g = grades.find((x) => x.id === e.target.value);
                            void change(m, { gradeId: g?.id ?? null }, g ? `${m.nom} devient ${g.nom}.` : `${m.nom} n'a plus de grade.`);
                          }}
                          className="w-40 bg-raise"
                        >
                          <option value={NONE}>Sans grade</option>
                          {grades.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.nom}
                            </option>
                          ))}
                        </Select>
                        <Button
                          variant="danger"
                          disabled={busy === m.id}
                          onClick={() => remove(m)}
                          onBlur={() => setConfirm(null)}
                          aria-label={confirm === m.id ? `Confirmer le retrait de ${m.nom}` : `Retirer ${m.nom}`}
                        >
                          {confirm === m.id ? "Confirmer" : "Retirer"}
                        </Button>
                      </div>
                      {sections.length > 0 && (
                        <MemberSections
                          member={m}
                          sections={sections}
                          onChange={(next) => change(m, { sections: next }, `Sections de ${m.nom} enregistrées.`)}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            {former.length > 0 && (
              <section aria-label="Anciens" className="flex flex-col gap-2 border-t border-line pt-4">
                <h3 className="m-0 font-serif text-[17px] font-bold">Anciens</h3>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {former.map((m) => (
                    <li key={m.id} className={cn("flex flex-wrap items-center gap-3 py-1.5", busy === m.id && "opacity-60")}>
                      {face(m, 40, true)}
                      <div className="flex min-w-0 flex-[1_1_180px] flex-col">
                        <Link href={`/admin/characters/${m.characterId}`} className="truncate text-[16px] font-bold hover:underline">
                          {m.nom}
                        </Link>
                        <span className="text-[15px] text-soft">
                          {[
                            grades.find((g) => g.id === m.gradeId)?.nom,
                            m.etatVie !== "EN_VIE" ? ETAT_LABELS[m.etatVie].toLowerCase() : "parti dans un autre groupe",
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      </div>
                      {m.etatVie === "EN_VIE" && version && (
                        <Button
                          disabled={busy !== null}
                          onClick={() =>
                            add({ id: m.characterId, nom: m.nom, imageUrl: m.imageUrl, joueur: m.joueur, groupe: null }, m.gradeId)
                          }
                        >
                          Faire revenir
                        </Button>
                      )}
                      <Button variant="danger" disabled={busy === m.id} onClick={() => remove(m)} onBlur={() => setConfirm(null)}>
                        {confirm === m.id ? "Confirmer" : "Retirer"}
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="m-0 text-[15px] text-soft">
              Chaque changement de cette page est enregistré tout de suite. Retirer quelqu&apos;un ne touche pas à sa fiche.
            </p>
          </div>
        </Panel>

        {version && (
          <Panel legend="Ajouter un membre" className="min-w-0 flex-[1_1_320px]">
            <div className="flex flex-col gap-4">
              <FilterSearch value={query} onValue={setQuery} placeholder="Un perso ou un joueur" />
              {grades.length > 0 && (
                <label className="flex items-center gap-3 text-[15px] font-semibold">
                  <span className="flex-none">Ajouter comme</span>
                  <Select value={addAs} onChange={(e) => setAddAs(e.target.value)}>
                    <option value={NONE}>Sans grade</option>
                    {grades.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nom}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
              {found.length === 0 ? (
                <p className="m-0 text-[16px] text-soft">Aucun perso trouvé.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col p-0">
                  {found.slice(0, SHOWN).map((c) => (
                    <li key={c.id} className="flex items-center gap-3 border-t border-line py-2.5">
                      {face(c, 40)}
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[16px] font-bold">{c.nom}</span>
                        <span className="truncate text-[15px] text-soft">{c.groupe ?? "Sans groupe"}</span>
                      </div>
                      <Button
                        variant="primary"
                        disabled={busy !== null}
                        onClick={() => add(c, addAs || null)}
                        aria-label={`Ajouter ${c.nom}`}
                      >
                        Ajouter
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              {found.length > SHOWN && (
                <p className="m-0 text-[15px] text-soft">{found.length - SHOWN} autres, précise la recherche.</p>
              )}
              <Link href="/admin/characters/new" className="text-[16px] font-semibold text-lilac underline-offset-4 hover:underline focus-visible:underline">
                Créer un nouveau perso
              </Link>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}

/** Champ enregistré en le quittant ou avec Entrée. */
function Typed({
  label,
  value,
  onSave,
  ...props
}: {
  label: string;
  value: string;
  placeholder: string;
  className?: string;
  onSave: (v: string) => void;
}) {
  const [v, setV] = useState(value);
  return (
    <TextInput
      {...props}
      aria-label={label}
      maxLength={80}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() !== value && onSave(v.trim())}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setV(value);
      }}
    />
  );
}

/** Sections d'un membre de service public, chacune avec son propre grade. */
function MemberSections({
  member,
  sections,
  onChange,
}: {
  member: MemberRow;
  sections: Section[];
  onChange: (next: MemberSection[]) => void;
}) {
  const mine = sections.filter((s) => member.sections.some((x) => x.sectionId === s.id));
  const others = sections.filter((s) => !mine.includes(s));
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {mine.map((s) => (
        <span key={s.id} className="flex items-center gap-2 border-l-5 pl-2.5" style={{ borderColor: s.color || "#B9ABCF" }}>
          <strong className="text-[15px]">{s.nom}</strong>
          {s.grades.length > 0 && (
            <Select
              aria-label={`Grade de ${member.nom} dans ${s.nom}`}
              value={member.sections.find((x) => x.sectionId === s.id)?.gradeId ?? NONE}
              onChange={(e) =>
                onChange(member.sections.map((x) => (x.sectionId === s.id ? { ...x, gradeId: e.target.value || null } : x)))
              }
              className="w-38 bg-raise"
            >
              <option value={NONE}>Sans grade</option>
              {s.grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nom}
                </option>
              ))}
            </Select>
          )}
          <button
            type="button"
            aria-label={`Retirer ${member.nom} de la section ${s.nom}`}
            onClick={() => onChange(member.sections.filter((x) => x.sectionId !== s.id))}
            className="flex h-11 w-9 cursor-pointer items-center justify-center text-soft hover:text-[#FF9AA0]"
          >
            <X className="h-4.5 w-4.5" aria-hidden />
          </button>
        </span>
      ))}
      {others.length > 0 && (
        <Select
          aria-label={`Ajouter une section à ${member.nom}`}
          value={NONE}
          onChange={(e) => e.target.value && onChange([...member.sections, { sectionId: e.target.value, gradeId: null }])}
          className="w-44 bg-raise text-soft"
        >
          <option value={NONE}>Ajouter une section</option>
          {others.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nom}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
