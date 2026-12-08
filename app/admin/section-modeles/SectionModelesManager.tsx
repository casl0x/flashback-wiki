"use client";

import {
  Button,
  Notice,
  Panel,
  TextInput,
} from "@/app/_composents/admin/ui";
import SectionGradesEditor, { type SectionGradeRow } from "@/app/_composents/admin/SectionGradesEditor";
import { saveSectionModeles } from "@/lib/admin/actions/section-modeles";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Section = { key: string; id: string | null; nom: string; color: string; grades: SectionGradeRow[] };
type Modele = {
  key: string;
  id: string | null;
  nom: string;
  sections: Section[];
  groupes: string[]; // services liés non dissous (lecture seule)
};

// Mêmes couleurs par défaut que l'éditeur de groupe, du plus haut au plus bas.
const SECTION_PALETTE = [
  "#E4B44A",
  "#8AB4FF",
  "#6EE7A0",
  "#FF8A8E",
  "#C98BFF",
  "#9AA0AA",
];

let seq = 0;

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

const arrowBtn =
  "flex h-4 w-7 items-center justify-center text-[#9AA0AA] hover:text-white disabled:opacity-30";

export default function SectionModelesManager({ initial }: { initial: Modele[] }) {
  const router = useRouter();
  const [modeles, setModeles] = useState(initial);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(
    null,
  );
  const dirty = JSON.stringify(modeles) !== JSON.stringify(initial);

  const patch = (key: string, p: Partial<Modele>) =>
    setModeles(modeles.map((m) => (m.key === key ? { ...m, ...p } : m)));

  const save = () =>
    start(async () => {
      setMsg(null);
      const r = await saveSectionModeles(
        modeles.map((m) => ({
          id: m.id,
          nom: m.nom,
          sections: m.sections.map((g) => ({
            id: g.id,
            nom: g.nom,
            color: g.color || null,
            grades: g.grades.map((x) => ({ id: x.id ?? null, nom: x.nom, color: x.color || null })),
          })),
        })),
      );
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      const synced = r.data.synced;
      setMsg({
        tone: "ok",
        text: synced.length
          ? `Modèles enregistrés. Services mis à jour : ${synced.join(" ; ")}.`
          : "Modèles enregistrés.",
      });
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      {modeles.length === 0 && (
        <p className="m-0 text-[13px] text-[#9AA0AA]">Aucun modèle.</p>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {modeles.map((m, mi) => (
          <Panel
            key={m.key}
            legend={m.nom || "Nouveau modèle"}
            aside={
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Monter ${m.nom || "ce modèle"}`}
                  disabled={mi === 0}
                  onClick={() => setModeles(move(modeles, mi, mi - 1))}
                  className={arrowBtn}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Descendre ${m.nom || "ce modèle"}`}
                  disabled={mi === modeles.length - 1}
                  onClick={() => setModeles(move(modeles, mi, mi + 1))}
                  className={arrowBtn}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Supprimer ${m.nom || "ce modèle"}`}
                  onClick={() =>
                    setModeles(modeles.filter((x) => x.key !== m.key))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-[#2C3038] text-[#A3A8B3] hover:text-[#FF8A8E]"
                >
                  <X className="h-4 w-4" />
                </button>
              </span>
            }
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <TextInput
                  aria-label="Nom du modèle"
                  placeholder="Ex. Police, Sheriff…"
                  value={m.nom}
                  onChange={(e) => patch(m.key, { nom: e.target.value })}
                  className="min-w-40 flex-[1_1_180px]"
                />
              </div>

              {m.groupes.length > 0 && (
                <p className="m-0 text-[12px] text-[#9AA0AA]">Services liés : {m.groupes.join(", ")}</p>
              )}

              <div className="flex flex-col gap-2">
                {m.sections.length === 0 && (
                  <p className="m-0 text-[13px] text-[#9AA0AA]">Aucune section.</p>
                )}
                {m.sections.map((g, gi) => {
                  const setSections = (sections: Section[]) =>
                    patch(m.key, { sections });
                  return (
                    <div
                      key={g.key}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-[#23262D] bg-[#0B0C0F] p-2"
                    >
                      <span className="flex flex-none flex-col">
                        <button
                          type="button"
                          aria-label={`Monter ${g.nom || "cette section"}`}
                          disabled={gi === 0}
                          onClick={() => setSections(move(m.sections, gi, gi - 1))}
                          className={arrowBtn}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Descendre ${g.nom || "cette section"}`}
                          disabled={gi === m.sections.length - 1}
                          onClick={() => setSections(move(m.sections, gi, gi + 1))}
                          className={arrowBtn}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </span>
                      <TextInput
                        aria-label="Nom de la section"
                        placeholder="Ex. K-9"
                        value={g.nom}
                        onChange={(e) =>
                          setSections(
                            m.sections.map((x) =>
                              x.key === g.key ? { ...x, nom: e.target.value } : x,
                            ),
                          )
                        }
                        className="min-w-32 flex-[1_1_150px]"
                      />
                      <input
                        type="color"
                        aria-label={`Couleur de ${g.nom || "cette section"}`}
                        value={g.color || "#9AA0AA"}
                        onChange={(e) =>
                          setSections(
                            m.sections.map((x) =>
                              x.key === g.key ? { ...x, color: e.target.value } : x,
                            ),
                          )
                        }
                        className="h-9 w-10 flex-none cursor-pointer rounded-md border border-[#3A3E47] bg-transparent p-1"
                      />
                      <button
                        type="button"
                        aria-label={`Retirer ${g.nom || "cette section"}`}
                        onClick={() =>
                          setSections(m.sections.filter((x) => x.key !== g.key))
                        }
                        className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-[#2C3038] text-[#A3A8B3] hover:text-[#FF8A8E]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                      <SectionGradesEditor
                        grades={g.grades}
                        onChange={(grades) =>
                          setSections(m.sections.map((x) => (x.key === g.key ? { ...x, grades } : x)))
                        }
                      />
                    </div>
                  );
                })}
                <Button
                  className="self-start"
                  onClick={() =>
                    patch(m.key, {
                      sections: [
                        ...m.sections,
                        {
                          key: `new-${++seq}`,
                          id: null,
                          nom: "",
                          color: SECTION_PALETTE[m.sections.length % SECTION_PALETTE.length],
                          grades: [],
                        },
                      ],
                    })
                  }
                >
                  + Ajouter une section
                </Button>
              </div>
            </div>
          </Panel>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          onClick={() =>
            setModeles([
              ...modeles,
              { key: `new-${++seq}`, id: null, nom: "", sections: [], groupes: [] },
            ])
          }
        >
          + Nouveau modèle
        </Button>
        <Button variant="primary" disabled={pending || !dirty} onClick={save}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        <Button disabled={!dirty || pending} onClick={() => setModeles(initial)}>
          Annuler
        </Button>
        <span className="text-[12px] text-[#9AA0AA]">
          Un modèle s’applique à un service depuis son éditeur ; les services liés (non dissous) suivent ensuite ses changements, grades de section compris. Une section ou un grade retiré reste dans les services où des persos l’ont encore.
        </span>
      </div>
    </div>
  );
}
