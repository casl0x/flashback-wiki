"use client";

import type { CharacterPageData, LinkedCharacter } from "@/lib/character-page";
import {
  CARD_H,
  CARD_TOP,
  CARD_W,
  COUPLE_COLOR,
  FAMILY_COLOR,
  ROW_H,
  buildFamilyTree,
  relationSentence,
  stripLinkWord,
  type FamilyTree,
  type TreeCard,
  type TreeCardKind,
} from "@/lib/family-tree";
import { EXTENDED_GROUPS, type RelationKind } from "@/lib/relation-kinds";
import { FALLBACK_COLOR, Portrait } from "@/app/_composents/v3/ui";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import { textOn } from "@/lib/color";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useMemo, useState } from "react";
import CharacterAvatar from "./CharacterAvatar";
import ProposeShortcut from "@/app/_composents/proposal/ProposeShortcut";
import SectionTitle from "./SectionTitle";

type View = "arbre" | "liste";

const TREE_PAD = 24;
const personHref = (id: string) => `/personnages/${id}`;

// ─── Couleurs ────────────────────────────────────────────────────────────────

const CARD_STYLE: Record<TreeCardKind, { border: string; label: string; dashed?: boolean }> = {
  self: { border: "#F4EEFF", label: "#5B21B6" },
  famille: { border: FAMILY_COLOR, label: FAMILY_COLOR },
  couple: { border: COUPLE_COLOR, label: COUPLE_COLOR },
  marie: { border: FAMILY_COLOR, label: FAMILY_COLOR },
  elargie: { border: "#9486AB", label: "#CDB4FF", dashed: true },
};

const GREY = "#B9ABCF";
const FOE = /\b(ennemi|ennemie|rival|rivale)/i;
const FRIEND = /\b(ami|amie|amis|amies)\b/i;

const plain = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/** Couleur du libellé d'un lien « autre » : rouge pour un ennemi, vert pour un ami. */
function otherColor(label: string): string {
  const t = plain(label);
  if (FOE.test(t)) return "#FF8A8E";
  if (FRIEND.test(t)) return "#6EE7A0";
  return GREY;
}

function listLabelColor(kind: RelationKind, label: string): string {
  switch (kind) {
    case "couple":
      return "#F39BC0";
    case "ex":
      return GREY;
    case "autre":
      return otherColor(label);
    default:
      return "#CDB4FF";
  }
}

// ─── Petits éléments ─────────────────────────────────────────────────────────

function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="m-0 text-[17px] font-bold">
      {children}
    </h3>
  );
}

/** Pastille arrondie vers la fiche d'un perso (Ex / Cœur, Autres liens). */
function Pill({ r, dashed }: { r: LinkedCharacter; dashed?: boolean }) {
  const color = dashed ? GREY : listLabelColor(r.kind, r.label);
  return (
    <Link
      href={personHref(r.id)}
      className={cn(
        "inline-flex max-w-full items-center gap-2 min-h-12 rounded-full border-2 py-1 pl-1.5 pr-4 text-[15px] no-underline hover:bg-panel",
        dashed ? "border-dashed border-[#5E4E77]" : "border-solid border-line",
      )}
    >
      <CharacterAvatar nom={r.nom} imageUrl={r.imageUrl} size={34} />
      <span className="truncate font-semibold text-[#F4EEFF]">{r.nom}</span>
      <span className="flex-none text-[14px] font-bold" style={{ color }}>
        {r.label}
      </span>
    </Link>
  );
}

/** Ex (et autres partenaires) puis Autres liens, sous l'arbre. */
function ExtraPills({
  hearts,
  others,
}: {
  hearts: LinkedCharacter[];
  others: LinkedCharacter[];
}) {
  if (hearts.length === 0 && others.length === 0) return null;
  const allEx = hearts.every((h) => h.kind === "ex");
  return (
    <div className="flex flex-col gap-4">
      {hearts.length > 0 && (
        <div className="flex flex-col gap-2">
          <GroupTitle>{allEx ? "Ex" : "Cœur"}</GroupTitle>
          <div className="flex flex-wrap gap-2">
            {hearts.map((r) => (
              <Pill key={r.relationId} r={r} dashed />
            ))}
          </div>
        </div>
      )}
      {[
        { title: "Belle-famille", items: others.filter((r) => r.kind === "belle-famille") },
        { title: "Autres liens", items: others.filter((r) => r.kind !== "belle-famille") },
      ].map(
        (g) =>
          g.items.length > 0 && (
            <div key={g.title} className="flex flex-col gap-2">
              <GroupTitle>{g.title}</GroupTitle>
              <div className="flex flex-wrap gap-2">
                {g.items.map((r) => (
                  <Pill key={r.relationId} r={r} />
                ))}
              </div>
            </div>
          ),
      )}
    </div>
  );
}

// ─── Vue Arbre (à partir de sm) ──────────────────────────────────────────────

function Legend({ tree }: { tree: FamilyTree }) {
  const items = [
    {
      label: "Parent et enfant",
      show: tree.cards.some((k) => k.kind === "famille"),
      swatch: <span className="inline-block w-7 border-t-[3px] border-solid border-[#CDB4FF]" />,
    },
    {
      label: "Mariés",
      show: tree.badges.some((b) => b.symbol === "∞"),
      swatch: <span className="inline-block h-1 w-7 border-y-2 border-solid border-[#CDB4FF]" />,
    },
    {
      label: "En couple",
      show: tree.badges.some((b) => b.symbol === "♥"),
      swatch: <span className="inline-block w-7 border-t-[3px] border-solid border-[#FF7FA3]" />,
    },
    {
      label: "Famille élargie",
      show: tree.cards.some((k) => k.kind === "elargie"),
      swatch: <span className="inline-block size-3.5 rounded-[3px] border border-dashed border-[#5E4E77]" />,
    },
  ].filter((i) => i.show);

  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-soft">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-2">
          <span aria-hidden className="inline-flex">
            {i.swatch}
          </span>
          {i.label}
        </span>
      ))}
    </div>
  );
}

function TreeCardButton({
  card,
  selected,
  onSelect,
}: {
  card: TreeCard;
  selected: boolean;
  onSelect: () => void;
}) {
  const s = CARD_STYLE[card.kind];
  const label =
    card.kind === "couple" || card.kind === "marie" ? stripLinkWord(card.label) : card.label;
  const light = selected || card.kind === "self";
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={card.sentence}
      aria-pressed={selected}
      className={cn(
        "absolute flex cursor-pointer flex-col overflow-hidden rounded-md border-[3px] text-center",
        s.dashed && !selected ? "border-dashed" : "border-solid",
        light ? "bg-foreground text-ink" : "bg-ink text-foreground",
      )}
      style={{
        left: card.x,
        top: card.y,
        width: CARD_W,
        height: CARD_H,
        borderColor: selected ? "#F4EEFF" : s.border,
      }}
    >
      <TreePhoto card={card} className="h-26 w-full" />
      <span className="flex min-h-0 flex-1 flex-col items-center justify-center px-1.5 pb-1">
        <span className="max-w-full truncate text-[13px] font-bold leading-tight" style={{ color: light ? "#5B21B6" : s.label }}>
          {label}
        </span>
        <span className="line-clamp-2 text-[15px] font-bold leading-[1.15]">{card.nom}</span>
        {card.joueur && <span className="max-w-full truncate text-[13px] leading-tight">{card.joueur}</span>}
      </span>
    </button>
  );
}

/** Photo du perso sur la couleur de sa version, ou ses initiales. */
function TreePhoto({ card, className }: { card: TreeCard; className: string }) {
  const bg = card.color || FALLBACK_COLOR;
  return (
    <span
      aria-hidden
      className={cn("flex flex-none items-center justify-center overflow-hidden font-display text-[34px] uppercase", className)}
      style={{ background: bg, color: textOn(bg) }}
    >
      {card.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cloudinaryUrl(card.imageUrl, "w_296,h_208,c_fill,g_auto,q_auto")}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        initials(card.nom)
      )}
    </span>
  );
}

function TreeView({
  tree,
  hearts,
  others,
  firstName,
}: {
  tree: FamilyTree;
  firstName: string;
  hearts: LinkedCharacter[];
  others: LinkedCharacter[];
}) {
  const [selectedKey, setSelectedKey] = useState("self");
  const selected = tree.cards.find((k) => k.key === selectedKey) ?? tree.cards.find((k) => k.kind === "self")!;

  return (
    <div className="hidden flex-col gap-4 sm:flex">
      <Legend tree={tree} />

      <div className="flex overflow-hidden rounded-md bg-panel">
        {/* Noms des rangées */}
        <div
          className="relative hidden w-[150px] flex-none md:block"
          style={{ height: tree.height }}
        >
          {tree.bands.map((b) => (
            <div
              key={b.key}
              className={cn(
                "absolute inset-x-0 flex flex-col justify-center gap-0.5 px-4",
                b.current && "bg-raise",
              )}
              style={{ top: b.top, height: ROW_H }}
            >
              <span
                className="display text-[24px]"
              >
                {b.current ? firstName : b.label}
              </span>
              <span className="text-[14px] leading-snug text-soft">{b.hint}</span>
            </div>
          ))}
        </div>

        {/* Arbre */}
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div
            className="relative w-full"
            style={{ height: tree.height, minWidth: tree.width + TREE_PAD * 2 }}
          >
            {tree.bands.map((b) => (
              <div
                key={b.key}
                aria-hidden
                className={cn("absolute inset-x-0", b.current && "bg-raise")}
                style={{ top: b.top, height: ROW_H }}
              />
            ))}

            <div
              className="absolute left-1/2 top-0"
              style={{ width: tree.width, height: tree.height, marginLeft: -tree.width / 2 }}
            >
              {tree.lines.map((l, i) => (
                <span
                  key={i}
                  aria-hidden
                  className="absolute"
                  style={{ left: l.x, top: l.y, width: l.w, height: l.h, background: l.color }}
                />
              ))}
              {tree.badges.map((b, i) => (
                <span
                  key={i}
                  aria-hidden
                  title={b.title}
                  className="absolute flex size-[30px] items-center justify-center rounded-full text-[17px] font-bold leading-none text-ink"
                  style={{
                    left: b.x - 15,
                    top: b.y - 15,
                    background: b.color,
                  }}
                >
                  {b.symbol}
                </span>
              ))}
              {tree.cards.map((card) => (
                <TreeCardButton
                  key={card.key}
                  card={card}
                  selected={card.key === selected.key}
                  onSelect={() => setSelectedKey(card.key)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        role="status"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md bg-lilac px-5 py-3.5 text-[17px] font-semibold text-ink"
      >
        <span className="min-w-0 flex-1">{selected.kind === "self" ? `Clique sur un proche pour voir son lien avec ${firstName}.` : selected.sentence}</span>
        {selected.kind !== "self" && (
          <Link
            href={personHref(selected.id)}
            className="flex-none font-bold text-ink underline underline-offset-4"
          >
            Voir sa fiche
          </Link>
        )}
      </div>

      <ExtraPills hearts={hearts} others={others} />
    </div>
  );
}

// ─── Vue Liste ───────────────────────────────────────────────────────────────

function ListCard({ r }: { r: LinkedCharacter }) {
  return (
    <Link
      href={personHref(r.id)}
      className="flex min-h-18 items-center gap-3.5 rounded-md bg-panel px-3.5 py-2.5 no-underline hover:bg-raise"
    >
      <Portrait nom={r.nom} imageUrl={r.imageUrl} color={r.version?.color} size={52} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[16px] font-bold leading-tight">
          {r.nom}
        </span>
        <span className="truncate text-[14px] text-soft">
          <span className="font-bold" style={{ color: listLabelColor(r.kind, r.label) }}>
            {r.label}
          </span>
          {r.joueur ? `, joué par ${r.joueur}` : ""}
        </span>
      </span>
    </Link>
  );
}

function ListView({ relations, className }: { relations: LinkedCharacter[]; className: string }) {
  const of = (...kinds: RelationKind[]) => relations.filter((r) => kinds.includes(r.kind));
  const groups: { key: string; label: string; items: LinkedCharacter[] }[] = [
    { key: "parent", label: "Parents", items: of("parent") },
    { key: "fratrie", label: "Frères et sœurs", items: of("fratrie") },
    { key: "enfant", label: "Enfants", items: of("enfant") },
    { key: "coeur", label: "Cœur", items: of("marie", "couple", "ex") },
    ...EXTENDED_GROUPS.map((g) => ({ key: g.kind, label: g.label, items: of(g.kind) })),
    { key: "belle-famille", label: "Belle-famille", items: of("belle-famille") },
    { key: "autre", label: "Autres liens", items: of("autre") },
  ].filter((g) => g.items.length > 0);

  return (
    <div className={cn("flex-col gap-5", className)}>
      {groups.map((g) => (
        <div key={g.key} className="flex flex-col gap-2">
          <GroupTitle>{g.label}</GroupTitle>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2.5">
            {g.items.map((r) => (
              <ListCard key={r.relationId} r={r} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Mobile : une carte par rangée ───────────────────────────────────────────

const MOBILE_ORDER: Record<TreeCardKind, number> = {
  self: 0,
  couple: 1,
  marie: 1,
  famille: 2,
  elargie: 3,
};

function MobileView({
  tree,
  hearts,
  others,
  firstName,
}: {
  tree: FamilyTree;
  firstName: string;
  hearts: LinkedCharacter[];
  others: LinkedCharacter[];
}) {
  return (
    <div className="flex flex-col gap-3 sm:hidden">
      {tree.bands.map((b) => {
        const cards = tree.cards
          .filter((k) => k.y === b.top + CARD_TOP)
          .sort((a, z) => MOBILE_ORDER[a.kind] - MOBILE_ORDER[z.kind] || a.x - z.x);
        return (
          <div
            key={b.key}
            className={cn("flex flex-col gap-2.5 rounded-md p-3", b.current ? "bg-raise" : "bg-panel")}
          >
            <span className="display text-[22px]">{b.current ? firstName : b.label}</span>
            <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
              {cards.map((k) => {
                const s = CARD_STYLE[k.kind];
                const prefix = k.kind === "couple" ? "♥ " : k.kind === "marie" ? "∞ " : "";
                const label =
                  k.kind === "self" ? k.label : `${prefix}${k.kind === "couple" || k.kind === "marie" ? stripLinkWord(k.label) : k.label}`;
                const self = k.kind === "self";
                const body = (
                  <>
                    <TreePhoto card={k} className="h-24 w-full" />
                    <span className="flex min-w-0 flex-col px-2 py-1.5">
                      <span className="truncate text-[13px] font-bold leading-tight" style={{ color: s.label }}>
                        {label}
                      </span>
                      <span className="line-clamp-2 text-[15px] font-bold leading-tight">{k.nom}</span>
                    </span>
                  </>
                );
                const cls = cn(
                  "flex h-full min-w-0 flex-col overflow-hidden rounded-md border-[3px] text-center no-underline",
                  s.dashed ? "border-dashed" : "border-solid",
                  self ? "bg-foreground text-ink" : "bg-ink text-foreground",
                );
                const style = { borderColor: s.border };
                return (
                  <li key={k.key} className="min-w-0">
                    {k.kind === "self" ? (
                      <div className={cls} style={style} aria-current="page">
                        {body}
                      </div>
                    ) : (
                      <Link href={personHref(k.id)} className={cls} style={style}>
                        {body}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      <ExtraPills hearts={hearts} others={others} />
    </div>
  );
}

// ─── Section ─────────────────────────────────────────────────────────────────

export default function CharacterRelations({ c }: { c: CharacterPageData }) {
  const tree = useMemo(() => buildFamilyTree(c), [c]);
  const [view, setView] = useState<View>("arbre");
  const firstName = c.nom.trim().split(/\s+/)[0];
  const title = tree ? `L’arbre de ${firstName}` : "Son entourage";

  const shortcut = (
    <ProposeShortcut
      kind="relation"
      character={{ id: c.id, nom: c.nom }}
      label="Proposer une relation"
    />
  );
  if (c.relations.length === 0)
    return (
      <section aria-labelledby="rel-h" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle id="rel-h">{title}</SectionTitle>
          {shortcut}
        </div>
        <p className="m-0 text-[17px] text-soft">Aucune relation pour l&apos;instant.</p>
      </section>
    );

  // Partenaires absents de l'arbre (ex, autres conjoints) et liens « autre ».
  const placed = new Set(tree?.cards.map((k) => k.key));
  const hearts = c.relations.filter(
    (r) => (r.kind === "ex" || r.kind === "couple" || r.kind === "marie") && !placed.has(r.relationId),
  );
  const others = c.relations.filter((r) => r.kind === "autre" || r.kind === "belle-famille");
  const sentences = c.relations.map((r) => `${r.nom} · ${relationSentence(c.nom, r.label)}`);

  return (
    <section aria-labelledby="rel-h" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle id="rel-h">{title}</SectionTitle>
        {tree && (
          <div role="tablist" aria-label="Affichage des relations" className="ml-auto hidden gap-1 rounded-md bg-panel p-1 sm:flex">
            {(["arbre", "liste"] as const).map((v) => {
              const active = view === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setView(v)}
                  className={cn(
                    "min-h-11 cursor-pointer rounded-md px-4 text-[15px] font-bold",
                    active
                      ? "bg-lilac text-ink"
                      : "hover:bg-raise",
                  )}
                >
                  {v === "arbre" ? "Arbre" : "Liste"}
                </button>
              );
            })}
          </div>
        )}
        {shortcut}
      </div>

      <span className="sr-only">{sentences.join(". ")}.</span>

      {tree ? (
        <>
          {view === "arbre" && <TreeView tree={tree} hearts={hearts} others={others} firstName={firstName} />}
          {view === "liste" && <ListView relations={c.relations} className="hidden sm:flex" />}
          <MobileView tree={tree} hearts={hearts} others={others} firstName={firstName} />
        </>
      ) : (
        <ListView relations={c.relations} className="flex" />
      )}
    </section>
  );
}
