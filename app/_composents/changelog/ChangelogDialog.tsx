"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { ChangelogItem, ChangelogKind, ChangelogPage } from "@/lib/changelog-feed";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";
import ChangelogList from "./ChangelogList";

const FILTERS: { kind: ChangelogKind; label: string }[] = [
  { kind: "all", label: "Tout" },
  { kind: "site", label: "Le site" },
  { kind: "wiki", label: "Le wiki" },
];

/**
 * Fenêtre « Nouveautés » : annonces du site et modifs du wiki dans une même frise,
 * avec un filtre, chargées par pages. `trigger` reçoit de quoi l'ouvrir.
 */
export default function ChangelogDialog({
  trigger,
  initialKind = "all",
  onOpen,
}: {
  trigger: (open: () => void) => ReactNode;
  initialKind?: ChangelogKind;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ChangelogKind>(initialKind);
  const [items, setItems] = useState<ChangelogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async (k: ChangelogKind, skip: number) => {
    setLoading(true);
    setError(false);
    if (skip === 0) setItems([]);
    try {
      const r = await fetch(`/api/changelog?scope=feed&kind=${k}&skip=${skip}`, {
        cache: "no-store",
      });
      if (!r.ok) throw new Error();
      const page: ChangelogPage = await r.json();
      setItems((prev) => (skip === 0 ? page.items : [...prev, ...page.items]));
      setTotal(page.total);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setKind(initialKind);
      void load(initialKind, 0);
      onOpen?.();
    }
  }

  function pick(k: ChangelogKind) {
    if (k === kind) return;
    setKind(k);
    void load(k, 0);
  }

  return (
    <>
      {trigger(() => onOpenChange(true))}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-3 pr-14">
            <Sparkles className="h-5 w-5 flex-none text-muted-foreground" aria-hidden />
            <DialogTitle className="m-0 whitespace-nowrap font-sans text-xl uppercase sm:text-2xl">
              Nouveautés
            </DialogTitle>
            <div role="group" aria-label="Filtrer" className="flex basis-full gap-1 sm:ml-auto sm:basis-auto">
              {FILTERS.map((f) => (
                <button
                  key={f.kind}
                  type="button"
                  aria-pressed={kind === f.kind}
                  onClick={() => pick(f.kind)}
                  className={cn(
                    "whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition-colors",
                    kind === f.kind
                      ? "bg-elevated font-bold text-foreground"
                      : "font-medium text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {items.length > 0 && (
              <div className="p-4 sm:p-5">
                <ChangelogList items={items} stickyDays />
              </div>
            )}
            {items.length === 0 && !loading && !error && (
              <p className="m-0 p-6 text-center text-sm text-muted-foreground">
                Rien pour le moment.
              </p>
            )}
            {error && (
              <p className="m-0 p-6 text-center text-sm text-muted-foreground">
                Impossible de charger les nouveautés.
              </p>
            )}
            {(loading || items.length < total) && (
              <div className="flex justify-center p-4">
                <Button
                  variant="secondary"
                  disabled={loading}
                  onClick={() => load(kind, items.length)}
                >
                  {loading ? "Chargement…" : "Afficher plus"}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
