"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Character } from "@/lib/db";

// Le minimum utile pour proposer une mention : un Character complet convient.
export type MentionCharacter = Pick<Character, "id" | "nom"> & {
  player?: { pseudo: string } | null;
};

type Props = {
  value: string;
  onChange: (value: string) => void;
  characters: MentionCharacter[];
  placeholder?: string;
  className?: string;
  /** Ajoute « Sous-titre » et « Liste » (texte long : page Lore). */
  blockTools?: boolean;
};

type Trigger = { start: number; query: string };

// Groupes mentionnables : chargés une seule fois (liste publique) à la première frappe de « @ ».
type GroupeOption = { slug: string; nom: string };
let groupesCache: Promise<GroupeOption[]> | null = null;
function loadGroupes(): Promise<GroupeOption[]> {
  groupesCache ??= fetch("/api/groupes")
    .then((r) => (r.ok ? r.json() : []))
    .then((list: { slug: string; nom: string }[]) => list.map((g) => ({ slug: g.slug, nom: g.nom })))
    .catch(() => {
      groupesCache = null;
      return [];
    });
  return groupesCache;
}

type Suggestion = { key: string; nom: string; insertId: string; hint?: string | null; groupe?: boolean };

// Cherche un « @mot » juste avant le curseur (le @ doit être en début de
// texte ou précédé d'un espace / retour à la ligne).
function findTrigger(text: string, caret: number): Trigger | null {
  const before = text.slice(0, caret);
  const m = /(?:^|\s)@([^\s@[\]()]*)$/.exec(before);
  if (!m) return null;
  return { start: caret - m[1].length - 1, query: m[1] };
}

const HEADING = /^#{1,3} /;
const LIST = /^(?:[-*•]|\d+[.)]) /;
const QUOTE = /^> /;

type BlockTool =
  | { kind: "line"; label: React.ReactNode; title: string; prefix: string; family: RegExp }
  | { kind: "link" | "rule"; label: React.ReactNode; title: string };

// Boutons de mise en page du texte long (page Lore), par groupes.
const BLOCK_TOOLS: BlockTool[][] = [
  [
    { kind: "line", label: "H1", title: "Grand titre (#)", prefix: "# ", family: HEADING },
    { kind: "line", label: "H2", title: "Sous-titre (##)", prefix: "## ", family: HEADING },
    { kind: "line", label: "H3", title: "Petit titre (###)", prefix: "### ", family: HEADING },
  ],
  [
    { kind: "line", label: "•", title: "Liste à puces (-)", prefix: "- ", family: LIST },
    { kind: "line", label: "1.", title: "Liste numérotée (1.)", prefix: "1. ", family: LIST },
    { kind: "line", label: "”", title: "Citation (>)", prefix: "> ", family: QUOTE },
  ],
  [
    { kind: "link", label: "🔗", title: "Lien : [texte](https://…)" },
    { kind: "rule", label: "―", title: "Séparateur (---)" },
  ],
];

// Textarea qui propose, dès qu'on tape « @ », la liste des personnages et
// insère la mention au format @[Nom](id) à la sélection.
export function MentionTextarea({
  value,
  onChange,
  characters,
  placeholder,
  className,
  blockTools = false,
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [trigger, setTrigger] = useState<Trigger | null>(null);
  const [active, setActive] = useState(0);

  const [groupes, setGroupes] = useState<GroupeOption[]>([]);
  const wantsGroupes = trigger !== null;
  useEffect(() => {
    if (!wantsGroupes) return;
    let alive = true;
    loadGroupes().then((g) => alive && setGroupes(g));
    return () => {
      alive = false;
    };
  }, [wantsGroupes]);

  const suggestions = useMemo<Suggestion[]>(() => {
    if (!trigger) return [];
    const q = trigger.query.toLowerCase();
    const chars: Suggestion[] = characters
      .filter((c) => {
        const pseudo = c.player?.pseudo ?? "";
        return (
          !q ||
          c.nom.toLowerCase().includes(q) ||
          pseudo.toLowerCase().includes(q)
        );
      })
      .map((c) => ({ key: c.id, nom: c.nom, insertId: c.id, hint: c.player?.pseudo }));
    const grps: Suggestion[] = groupes
      .filter((g) => !q || g.nom.toLowerCase().includes(q))
      .map((g) => ({ key: `g:${g.slug}`, nom: g.nom, insertId: `g:${g.slug}`, hint: "Groupe", groupe: true }));
    // Les groupes dont le nom commence par la saisie passent avant les persos qui la contiennent seulement.
    return [...grps.filter((g) => q && g.nom.toLowerCase().startsWith(q)), ...chars, ...grps.filter((g) => !q || !g.nom.toLowerCase().startsWith(q))].slice(0, 8);
  }, [trigger, characters, groupes]);

  function refresh(el: HTMLTextAreaElement) {
    setTrigger(findTrigger(el.value, el.selectionStart));
    setActive(0);
  }

  function pick(c: Suggestion) {
    const el = ref.current;
    if (!trigger || !el) return;
    const caret = el.selectionStart;
    const insert = `@[${c.nom}](${c.insertId}) `;
    const next = value.slice(0, trigger.start) + insert + value.slice(caret);
    onChange(next);
    setTrigger(null);
    const pos = trigger.start + insert.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  }

  // Entoure la sélection (ou insère des marqueurs vides) avec la mise en forme
  function wrap(marker: string) {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const selected = value.slice(a, b);
    const next =
      value.slice(0, a) + marker + selected + marker + value.slice(b);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + marker.length, b + marker.length);
    });
  }

  // Préfixe la ligne du curseur (titre, liste, citation). Si la ligne a déjà un préfixe de
  // la même famille, un autre bouton le remplace et le même bouton le retire.
  function toggleLine(prefix: string, family: RegExp) {
    const el = ref.current;
    if (!el) return;
    const caret = el.selectionStart;
    const start = caret === 0 ? 0 : value.lastIndexOf("\n", caret - 1) + 1;
    const end = value.indexOf("\n", start);
    const line = value.slice(start, end === -1 ? value.length : end);
    const existing = family.exec(line)?.[0] ?? "";
    const replacement = existing === prefix ? "" : prefix;
    onChange(value.slice(0, start) + replacement + value.slice(start + existing.length));
    const pos = Math.max(start, caret + replacement.length - existing.length);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  }

  // Séparateur horizontal sur sa propre ligne, après la ligne du curseur.
  function insertRule() {
    const el = ref.current;
    if (!el) return;
    const caret = el.selectionStart;
    const lineEnd = value.indexOf("\n", caret);
    const at = lineEnd === -1 ? value.length : lineEnd;
    const insert = "\n\n---\n\n";
    onChange(value.slice(0, at) + insert + value.slice(at));
    const pos = at + insert.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  }

  // Insère [texte](https://) autour de la sélection et sélectionne l'adresse à coller.
  function insertLink() {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const label = value.slice(a, b) || "texte";
    const insert = `[${label}](https://)`;
    onChange(value.slice(0, a) + insert + value.slice(b));
    const urlStart = a + label.length + 3;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(urlStart, urlStart + "https://".length);
    });
  }

  const tools: { label: React.ReactNode; title: string; marker: string }[] = [
    { label: <b>G</b>, title: "Gras (Ctrl+B)", marker: "**" },
    { label: <i>I</i>, title: "Italique (Ctrl+I)", marker: "*" },
    { label: <u>S</u>, title: "Souligné (Ctrl+U)", marker: "__" },
    { label: <s>B</s>, title: "Barré", marker: "~~" },
  ];

  return (
    <div className="relative">
      <div className="mb-1.5 flex flex-wrap items-center gap-1">
        {tools.map((t) => (
          <button
            key={t.marker}
            type="button"
            title={t.title}
            aria-label={t.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => wrap(t.marker)}
            className="h-7 min-w-7 cursor-pointer rounded-md border border-[#3A3E47] bg-[#15171B] px-2 text-[13px] text-[#ECECEE] hover:bg-[#23262D]"
          >
            {t.label}
          </button>
        ))}
        {blockTools && (
          <>
            {BLOCK_TOOLS.map((group, gi) => (
              <span key={gi} className="ml-1 flex items-center gap-1 border-l border-[#2A2D35] pl-2">
                {group.map((t) => (
                  <button
                    key={t.title}
                    type="button"
                    title={t.title}
                    aria-label={t.title}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      t.kind === "line"
                        ? toggleLine(t.prefix, t.family)
                        : t.kind === "link"
                          ? insertLink()
                          : insertRule()
                    }
                    className="h-7 min-w-7 cursor-pointer rounded-md border border-[#3A3E47] bg-[#15171B] px-2 text-[12px] font-bold text-[#ECECEE] hover:bg-[#23262D]"
                  >
                    {t.label}
                  </button>
                ))}
              </span>
            ))}
          </>
        )}
        {!blockTools && (
          <span className="ml-1 text-[11px] text-[#7C8190]">
            **gras** · *italique* · __souligné__ · ~~barré~~
          </span>
        )}
      </div>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => {
          onChange(e.currentTarget.value);
          refresh(e.currentTarget);
        }}
        onClick={(e) => refresh(e.currentTarget)}
        onKeyUp={(e) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
            refresh(e.currentTarget);
          }
        }}
        onBlur={() => setTrigger(null)}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey) {
            const k = e.key.toLowerCase();
            const marker = k === "b" ? "**" : k === "i" ? "*" : k === "u" ? "__" : null;
            if (marker) {
              e.preventDefault();
              wrap(marker);
              return;
            }
          }
          if (!trigger || suggestions.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i - 1 + suggestions.length) % suggestions.length);
          } else if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            pick(suggestions[active]);
          } else if (e.key === "Escape") {
            setTrigger(null);
          }
        }}
        placeholder={placeholder}
        className={className}
      />
      {trigger && suggestions.length > 0 && (
        <ul className="absolute left-0 top-full z-20 mt-1 max-h-60 w-72 overflow-auto rounded-lg border border-[#3A3E47] bg-[#14161B] py-1 shadow-lg">
          {suggestions.map((c, i) => (
            <li key={c.key}>
              <button
                type="button"
                // mouseDown pour agir avant le blur du textarea
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(c);
                }}
                className={`flex w-full items-baseline gap-2 px-3 py-1.5 text-left text-[13px] text-[#ECECEE] ${
                  i === active ? "bg-[#2A2D35]" : ""
                }`}
              >
                <span>{c.nom}</span>
                {c.hint && (
                  <span
                    className={`text-[11px] ${c.groupe ? "rounded bg-[#23262D] px-1.5 font-bold uppercase tracking-wide text-[#8AB4FF]" : "text-[#9AA0AA]"}`}
                  >
                    {c.hint}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
