"use client";

import {
  SUPPORT_DEFAULT,
  SUPPORT_MAX,
  SUPPORT_MIN,
  SUPPORT_PRESETS,
} from "@/lib/support";
import { cn } from "@/lib/utils";
import { Heart } from "lucide-react";
import { useState } from "react";

/** Choix du montant puis envoi vers Stripe Checkout (POST classique, redirection 303). */
export function SupportForm() {
  const [amount, setAmount] = useState(String(SUPPORT_DEFAULT));
  const [sending, setSending] = useState(false);

  return (
    <form
      action="/api/support/checkout"
      method="POST"
      onSubmit={() => setSending(true)}
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5"
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-text-primary">
          Choisis un montant
        </legend>
        <div className="flex flex-wrap gap-2">
          {SUPPORT_PRESETS.map((p) => {
            const active = amount === String(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => setAmount(String(p))}
                aria-pressed={active}
                className={cn(
                  "min-w-16 cursor-pointer rounded-lg border px-4 py-2 text-sm font-semibold transition-colors",
                  active
                    ? "border-accent bg-accent-bg text-text-primary"
                    : "border-border text-text-secondary hover:bg-active hover:text-text-primary",
                )}
              >
                {p} €
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm text-text-secondary">
        Ou un autre montant (de {SUPPORT_MIN} à {SUPPORT_MAX} €)
        <div className="relative max-w-40">
          <input
            name="amount"
            inputMode="decimal"
            required
            pattern="\d{1,4}([.,]\d{1,2})?"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-lg border border-border bg-background py-2 pl-3 pr-8 text-text-primary outline-none focus:border-accent"
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-text-muted">
            €
          </span>
        </div>
      </label>

      <button
        type="submit"
        disabled={sending}
        className="flex w-fit cursor-pointer items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent/90 disabled:cursor-wait disabled:opacity-70"
      >
        <Heart className="size-4" aria-hidden />
        {sending ? "Redirection vers Stripe…" : "Soutenir le wiki"}
      </button>
      <p className="text-xs text-text-muted">
        Paiement sécurisé par Stripe (carte, Bancontact, Apple Pay, Google Pay…).
        Le wiki ne voit jamais tes coordonnées bancaires.
      </p>
    </form>
  );
}
