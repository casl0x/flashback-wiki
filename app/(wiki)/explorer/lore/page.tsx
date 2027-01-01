import LoreProposeButton from "@/app/_composents/lore/LoreProposeButton";
import LoreStage from "@/app/_composents/lore/LoreStage";
import { ExplorerSwitch } from "@/app/_composents/v3/ui";
import { getAdminLevel } from "@/lib/admin/auth";
import { getLoreByVersion } from "@/lib/lore";
import { withTwitchPreviews } from "@/lib/lore-twitch";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Lore – Flashback Wiki",
  description:
    "Les événements marquants de Flashback WL, version par version, avec les clips à revoir.",
};

export default async function LorePage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string; e?: string }>;
}) {
  const { v, e } = await searchParams;
  // Le lien vers l'admin n'est proposé qu'à l'équipe, quand il n'y a encore rien à afficher.
  const { userId } = await auth();
  const isTeam = (await getAdminLevel(userId)) !== null;

  const versions = await withTwitchPreviews(await getLoreByVersion());

  return (
    <main className="wrap-v3 flex flex-col gap-6 pb-16 pt-6 lg:pt-8">
      <ExplorerSwitch active="lore" />
      <h1 className="display m-0 text-[clamp(60px,9vw,116px)] leading-[0.95]">Le lore</h1>
      {versions.length === 0 ? (
        <div className="flex flex-col items-start gap-5">
          <p className="m-0 text-[17px] text-soft">
            Aucun événement pour l’instant.
            {isTeam && (
              <>
                {" "}
                Ajoute-en depuis{" "}
                <Link href="/admin/lore" className="text-lilac underline underline-offset-4">
                  la page Lore de l’admin
                </Link>
                .
              </>
            )}
          </p>
          <LoreProposeButton />
        </div>
      ) : (
        <LoreStage versions={versions} initialVersion={v} initialEvent={e} />
      )}
    </main>
  );
}
