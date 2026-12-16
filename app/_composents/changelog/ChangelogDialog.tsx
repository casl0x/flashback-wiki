"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { ChangelogItem, ChangelogPage } from "@/lib/changelog-feed";
import { History } from "lucide-react";
import { useCallback, useState } from "react";
import ChangelogList from "./ChangelogList";

/** Bouton « Historique complet » + fenêtre avec toutes les mises à jour, chargées par pages. */
export default function ChangelogDialog({ total: initialTotal }: { total: number }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ChangelogItem[]>([]);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async (skip: number) => {
    setLoading(true);
    setError(false);
    try {
      const r = await fetch(`/api/changelog?scope=wiki&skip=${skip}`, { cache: "no-store" });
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
    if (next) void load(0);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Historique complet →
      </button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-2xl">
          <div className="flex items-center gap-3 border-b border-border px-4 py-4 pr-14">
            <History className="h-5 w-5 flex-none text-muted-foreground" aria-hidden />
            <DialogTitle className="m-0 whitespace-nowrap font-sans text-xl uppercase sm:text-2xl">
              Historique complet
            </DialogTitle>
            <span className="ml-auto whitespace-nowrap text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {total.toLocaleString("fr-FR")} entrées
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {items.length > 0 && <ChangelogList items={items} stickyDays />}
            {items.length === 0 && !loading && !error && (
              <p className="m-0 p-6 text-center text-sm text-muted-foreground">
                Aucune mise à jour pour le moment.
              </p>
            )}
            {error && (
              <p className="m-0 p-6 text-center text-sm text-muted-foreground">
                Impossible de charger l’historique.
              </p>
            )}
            {(loading || items.length < total) && (
              <div className="flex justify-center p-4">
                <Button
                  variant="secondary"
                  disabled={loading}
                  onClick={() => load(items.length)}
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
