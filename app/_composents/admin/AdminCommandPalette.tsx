"use client";

import { CREATE_ACTIONS, navFor } from "@/lib/admin/nav";
import { canAccess, type AdminLevel } from "@/lib/admin/permissions";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Événement global qui ouvre la palette (bouton « Rechercher » du menu). */
export const OPEN_ADMIN_SEARCH = "admin:open-search";

type Hit = { kind: "character" | "player" | "groupe"; id: string; label: string; sub: string | null };

const KIND_LABEL: Record<Hit["kind"], string> = {
  character: "Personnages",
  player: "Joueurs",
  groupe: "Organisations",
};
const HREF: Record<Hit["kind"], (id: string) => string> = {
  character: (id) => `/admin/characters/${id}`,
  player: (id) => `/admin/players/${id}`,
  groupe: (id) => `/admin/groupes/${id}`,
};

const itemCls =
  "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-[14px] text-[#C4C7CF] data-[selected=true]:bg-[#1F2A44] data-[selected=true]:text-white";
const groupCls =
  "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.12em] [&_[cmdk-group-heading]]:text-[#8A909B]";

/**
 * Palette de recherche de l'admin (⌘K / Ctrl+K) : pages de l'admin, créations rapides
 * et recherche de personnages, joueurs et organisations.
 */
export default function AdminCommandPalette({ level }: { level: AdminLevel | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_ADMIN_SEARCH, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_ADMIN_SEARCH, onOpen);
    };
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/admin/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((data: Hit[]) => setHits(data))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  const pages = navFor(level).flatMap((g) => g.items);
  const creates = CREATE_ACTIONS.filter((a) => canAccess(level, a.section));
  const shownHits = q.trim().length >= 2 ? hits : [];
  const kinds = (Object.keys(KIND_LABEL) as Hit["kind"][]).filter((k) => shownHits.some((h) => h.kind === k));

  return (
    <Command.Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQ("");
      }}
      label="Rechercher dans l’admin"
      overlayClassName="fixed inset-0 z-[60] bg-black/60"
      contentClassName="fixed left-1/2 top-[12vh] z-[61] w-[min(640px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-xl border border-[#2B2E35] bg-[#121418] text-[#ECECEE] shadow-2xl"
    >
      <Command.Input
        value={q}
        onValueChange={setQ}
        placeholder="Rechercher un personnage, un joueur, une organisation, une page…"
        className="h-12 w-full border-b border-[#23262D] bg-transparent px-4 text-[15px] text-[#ECECEE] outline-none placeholder:text-[#8A909B]"
      />
      <Command.List className="max-h-[60vh] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-[13px] text-[#9AA0AA]">Aucun résultat.</Command.Empty>
        {kinds.map((k) => (
          <Command.Group key={k} heading={KIND_LABEL[k]} className={groupCls}>
            {shownHits
              .filter((h) => h.kind === k)
              .map((h) => (
                <Command.Item
                  key={`${k}-${h.id}`}
                  value={`${k}-${h.id} ${h.label} ${h.sub ?? ""}`}
                  onSelect={() => go(HREF[k](h.id))}
                  className={itemCls}
                >
                  <span className="flex-1 truncate font-semibold">{h.label}</span>
                  {h.sub && <span className="truncate text-[12px] text-[#9AA0AA]">{h.sub}</span>}
                </Command.Item>
              ))}
          </Command.Group>
        ))}
        <Command.Group heading="Pages" className={groupCls}>
          {pages.map((p) => (
            <Command.Item
              key={p.href}
              value={`page ${p.label} ${p.keywords ?? ""}`}
              onSelect={() => go(p.href)}
              className={itemCls}
            >
              {p.label}
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="Créer" className={groupCls}>
          {creates.map((c) => (
            <Command.Item
              key={c.href}
              value={`créer nouveau ${c.label}`}
              onSelect={() => go(c.href)}
              className={itemCls}
            >
              + {c.label}
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
