"use client";

import { Button, Notice } from "@/app/_composents/admin/ui";
import { CustomBadgePill } from "@/app/_composents/user/badges";
import { assignCustomBadge, unassignCustomBadge } from "@/lib/admin/actions/badges";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

type BadgeOption = { id: string; label: string; description: string | null; icon: string; color: string };

type Props = {
  userProfileId: string;
  clerkUserId: string;
  name: string;
  badges: BadgeOption[];
  /** Ids des badges personnalisés déjà attribués à ce membre. */
  ownedIds: string[];
};

/** Bouton « Badge » d'une ligne de membre : attribuer ou retirer un badge personnalisé. */
export default function BadgeButton({ userProfileId, clerkUserId, name, badges, ownedIds }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const owned = new Set(ownedIds);

  function toggle(b: BadgeOption) {
    start(async () => {
      setError(null);
      const r = owned.has(b.id)
        ? await unassignCustomBadge(b.id, userProfileId)
        : await assignCustomBadge(b.id, clerkUserId);
      if (!r.ok) return setError(r.error);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}
        className="min-h-8 px-2.5 text-[14px]"
      >
        Badge
      </Button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(92vw,460px)] rounded-md border border-line bg-panel p-0 text-foreground backdrop:bg-black/60"
      >
        <div className="flex flex-col gap-3.5 p-5">
          <h2 className="m-0 text-[17px] font-bold">Badges de {name}</h2>
          {badges.length === 0 ? (
            <p className="m-0 text-[14px] text-soft">
              Aucun badge personnalisé pour l’instant.{" "}
              <Link href="/admin/badges" className="font-semibold text-lilac underline-offset-4 hover:underline focus-visible:underline hover:text-foreground">
                En créer un
              </Link>
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {badges.map((b) => {
                const has = owned.has(b.id);
                return (
                  <li key={b.id} className="flex items-center justify-between gap-3">
                    <CustomBadgePill badge={b} />
                    <Button
                      variant={has ? "secondary" : "primary"}
                      disabled={pending}
                      onClick={() => toggle(b)}
                      className="min-h-8 px-2.5 text-[14px]"
                    >
                      {has ? "Retirer" : "Attribuer"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex justify-end">
            <Button onClick={() => dialog.current?.close()}>Fermer</Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
