import { Poster } from "@/app/_composents/v3/ui";
import Link from "next/link";
import type { PageStat } from "./TopPages";

/** Affiches des persos les plus consultés. */
export default function TopPagesUI({ pages, title }: { pages: PageStat[]; title: string }) {
  return (
    <section className="wrap-v3 flex flex-col gap-5 pt-16">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="h2-v3">{title}</h2>
        <Link href="/personnages" className="font-semibold text-lilac underline underline-offset-4 hover:text-white">
          Tout l’univers
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {pages.map((p) => (
          <Poster
            key={p.path}
            href={p.path}
            nom={p.name}
            sub={`${p.views.toLocaleString("fr-FR")} vues`}
            imageUrl={p.image || null}
            versions={p.versionId ? [{ id: p.versionId, color: p.versionColor }] : []}
          />
        ))}
      </div>
    </section>
  );
}
