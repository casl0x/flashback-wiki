"use client";

import { Button, Notice } from "@/app/_composents/admin/ui";
import {
  claimModerationItem,
  releaseModerationItem,
} from "@/lib/admin/actions/claims";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Bandeau « ticket » au-dessus du détail : qui s'en occupe, prendre / libérer. */
export function ClaimBar({
  tab,
  itemId,
  claim,
  meId,
}: {
  tab: string;
  itemId: string;
  claim: { userId: string; name: string } | null;
  meId: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const mine = !!claim && claim.userId === meId;

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Erreur.");
      else router.refresh();
    });
  }

  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[10px] border border-[#23262D] bg-[#15171B] px-4 py-2.5">
      <span
        className="flex-none rounded-full px-2.5 py-0.5 text-[12px] font-bold"
        style={
          claim
            ? mine
              ? { background: "#12301F", color: "#6EE7A0" }
              : { background: "#13213A", color: "#8AB4FF" }
            : { background: "#33210F", color: "#F6B26B" }
        }
      >
        {claim ? (mine ? "Pris par toi" : `Pris par ${claim.name}`) : "Pas encore pris"}
      </span>
      <span className="flex-1" />
      {!claim && (
        <Button
          variant="primary"
          disabled={pending}
          onClick={() => run(() => claimModerationItem(tab, itemId))}
        >
          Je m’en occupe
        </Button>
      )}
      {claim && mine && (
        <Button
          disabled={pending}
          onClick={() => run(() => releaseModerationItem(tab, itemId))}
        >
          Libérer
        </Button>
      )}
      {claim && !mine && (
        <Button
          disabled={pending}
          onClick={() => run(() => claimModerationItem(tab, itemId))}
        >
          Reprendre
        </Button>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
