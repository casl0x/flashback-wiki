"use client";

import SearchSelect from "@/app/_composents/admin/SearchSelect";
import { Button, Field, Notice, Panel, Select, Tag, TextArea } from "@/app/_composents/admin/ui";
import { deleteLien, saveLien, type LienInput } from "@/lib/admin/actions/groupe-liens";
import { textOn } from "@/lib/color";
import { LIEN_META, LIEN_TYPES, isLienType, lienMot } from "@/lib/groupe-lien-kinds";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

type Lien = LienInput & { id: string };

export default function LiensManager({
  liens,
  groupes,
  versions,
  defaultVersion,
}: {
  liens: Lien[];
  groupes: { id: string; nom: string }[];
  versions: { id: string; color: string }[];
  defaultVersion: string;
}) {
  const router = useRouter();
  const [version, setVersion] = useState(defaultVersion);
  const empty = (versionId: string): LienInput => ({ groupeAId: "", groupeBId: "", versionId, type: "ALLIES", note: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [f, setF] = useState<LienInput>(() => empty(defaultVersion));
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const formRef = useRef<HTMLDivElement>(null);

  const nom = new Map(groupes.map((g) => [g.id, g.nom]));
  const options = groupes.map((g) => ({ value: g.id, label: g.nom }));
  const sens = isLienType(f.type) ? LIEN_META[f.type].sens : undefined;
  const shown = liens.filter((l) => l.versionId === version);

  function reset(versionId = version) {
    setEditing(null);
    setConfirm(false);
    setF(empty(versionId));
  }
  function edit({ id, ...rest }: Lien) {
    setEditing(id);
    setConfirm(false);
    // Un type retiré depuis doit être choisi à nouveau.
    setF({ ...rest, type: isLienType(rest.type) ? rest.type : "" });
    setMsg(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  const save = () =>
    start(async () => {
      const r = await saveLien(editing, f);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      setMsg({ tone: "ok", text: editing ? "Lien modifié." : "Lien ajouté." });
      setVersion(f.versionId);
      reset(f.versionId);
      router.refresh();
    });
  const remove = () =>
    start(async () => {
      if (!editing) return;
      if (!confirm) return setConfirm(true);
      const r = await deleteLien(editing);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      setMsg({ tone: "ok", text: "Lien supprimé." });
      reset();
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div className="flex flex-wrap items-start gap-4">
        <Panel
          className="min-w-0 flex-[999_1_520px]"
          legend={`${shown.length} lien${shown.length > 1 ? "s" : ""} en ${version}`}
          aside={
            <div role="group" aria-label="Version" className="flex flex-wrap justify-end gap-1.5">
              {versions.map((v) => {
                const on = v.id === version;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setVersion(v.id);
                      if (!editing) setF({ ...f, versionId: v.id });
                    }}
                    className="min-h-11 cursor-pointer rounded-md bg-deep px-3 font-display text-[19px]"
                    style={on ? { background: v.color, color: textOn(v.color) } : { color: v.color }}
                  >
                    {v.id}
                  </button>
                );
              })}
            </div>
          }
        >
          {shown.length === 0 ? (
            <p className="m-0 text-[16px] text-soft">Aucun lien dans cette version pour l&apos;instant.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {shown.map((l) => {
                const meta = isLienType(l.type) ? LIEN_META[l.type] : null;
                return (
                  <li
                    key={l.id}
                    className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3.5", editing === l.id && "bg-raise px-3")}
                  >
                    <span className="w-24 flex-none">
                      <Tag color={meta?.color}>{meta?.label ?? l.type}</Tag>
                    </span>
                    <span className="flex min-w-0 flex-[1_1_220px] flex-col">
                      <strong className="text-[16px]">
                        {nom.get(l.groupeAId)} {lienMot(l.type)} {nom.get(l.groupeBId)}
                      </strong>
                      {!meta && <span className="text-[15px] text-[#F5B83D]">Ce type n&apos;existe plus : choisis-en un autre pour l&apos;afficher sur le site.</span>}
                      {l.note && <span className="text-[15px] text-soft">{l.note}</span>}
                    </span>
                    <Button onClick={() => edit(l)} aria-label={`Modifier le lien entre ${nom.get(l.groupeAId)} et ${nom.get(l.groupeBId)}`}>
                      Modifier
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <div ref={formRef} className="min-w-0 flex-[1_1_340px] scroll-mt-20">
          <Panel legend={editing ? "Modifier le lien" : "Nouveau lien"}>
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <div className="flex flex-col gap-1.5 text-[15px] font-semibold">
                Premier groupe
                <SearchSelect
                  label="Premier groupe"
                  options={options.filter((o) => o.value !== f.groupeBId)}
                  value={f.groupeAId || null}
                  onChange={(v) => setF({ ...f, groupeAId: v ?? "" })}
                  placeholder="Chercher un groupe"
                />
              </div>
              <div className="grid grid-cols-[1.4fr_1fr] gap-3">
                <Field label="Type de lien">
                  <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
                    {!f.type && <option value="">Choisir</option>}
                    {LIEN_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {LIEN_META[t].label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Version">
                  <Select value={f.versionId} onChange={(e) => setF({ ...f, versionId: e.target.value })}>
                    {versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="flex flex-col gap-1.5 text-[15px] font-semibold">
                Second groupe
                <SearchSelect
                  label="Second groupe"
                  options={options.filter((o) => o.value !== f.groupeAId)}
                  value={f.groupeBId || null}
                  onChange={(v) => setF({ ...f, groupeBId: v ?? "" })}
                  placeholder="Chercher un groupe"
                />
              </div>
              {sens && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-deep p-3">
                  <span className="min-w-0 flex-1 text-[16px]">
                    <strong>{nom.get(f.groupeAId) ?? "Le premier groupe"}</strong> {sens.verbe}{" "}
                    <strong>{nom.get(f.groupeBId) ?? "le second groupe"}</strong>
                  </span>
                  <Button onClick={() => setF({ ...f, groupeAId: f.groupeBId, groupeBId: f.groupeAId })}>Inverser</Button>
                </div>
              )}
              <Field label="Pourquoi, en une phrase">
                <TextArea maxLength={200} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" disabled={pending || !f.groupeAId || !f.groupeBId || !f.type}>
                  {pending ? "Enregistrement…" : editing ? "Enregistrer" : "Ajouter le lien"}
                </Button>
                {editing && (
                  <>
                    <Button onClick={() => reset()} disabled={pending}>
                      Annuler
                    </Button>
                    <Button variant="danger" onClick={remove} disabled={pending}>
                      {confirm ? "Confirmer la suppression" : "Supprimer"}
                    </Button>
                  </>
                )}
              </div>
              <p className="m-0 text-[15px] text-soft">Le lien apparaît aussi sur la page des deux groupes.</p>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  );
}
