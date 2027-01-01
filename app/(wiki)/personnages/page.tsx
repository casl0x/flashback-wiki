import CharactersExplorer from "@/app/_composents/characters/CharactersExplorer";
import { CreateCharacterButton } from "@/app/_composents/user/CreateCharacterButton";
import { ExplorerSwitch } from "@/app/_composents/v3/ui";
import { getGroupeLiens } from "@/lib/groupe-liens";
import { prisma } from "@/lib/db";
import { getWikiData } from "@/lib/wiki-data";
import type { Metadata } from "next";
import { Suspense } from "react";

export const revalidate = 300;

export const metadata: Metadata = { title: "Personnages et groupes – Flashback Wiki" };

export default async function CharactersPage() {
  const [{ characters, groupes, versions }, liens] = await Promise.all([getWikiData(), getGroupeLiens()]);
  // Catégories des entreprises / services publics / associations (sous-filtres de la vue Groupes).
  const categories = await prisma.groupeCategorie
    .findMany({
      orderBy: [{ ordre: "asc" }, { nom: "asc" }],
      select: { id: true, nom: true, type: true },
    })
    .catch(() => []);

  return (
    <main className="wrap-v3 flex flex-col gap-6 py-6 lg:py-8">
      <ExplorerSwitch active="univers" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display m-0 text-[clamp(60px,9vw,116px)] leading-[0.95]">L&apos;univers</h1>
        <CreateCharacterButton />
      </div>
      <Suspense>
      <CharactersExplorer
        characters={characters}
        groupes={groupes}
        categories={categories}
        versions={versions}
        liens={liens}
      />
      </Suspense>
    </main>
  );
}
