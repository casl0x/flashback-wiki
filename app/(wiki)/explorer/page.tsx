import { cloudinaryUrl } from "@/lib/cloudinary";
import { prisma } from "@/lib/db";
import { parseClipInputs } from "@/lib/lore";
import { getWikiData } from "@/lib/wiki-data";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Explorer – Flashback Wiki",
};

function Band({
  href,
  title,
  text,
  counts,
  color,
  children,
}: {
  href: string;
  title: string;
  text: string;
  counts: string[];
  color: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className="group relative block flex-1 overflow-hidden text-ink no-underline focus-visible:-outline-offset-8 focus-visible:outline-ink" style={{ background: color }}>
      <span className="wrap-v3 relative flex h-full min-h-80 flex-col justify-center gap-4 py-10 lg:min-h-110">
        <span className="display text-[clamp(96px,17vw,224px)] leading-[0.9] transition-transform duration-300 motion-safe:group-hover:translate-x-2">
          {title}
        </span>
        <span className="max-w-115 text-[18px] font-semibold leading-snug sm:text-[20px]">{text}</span>
        <span className="flex flex-wrap gap-2">
          {counts.map((c) => (
            <span key={c} className="rounded-md border-2 border-ink px-3.5 py-1.5 text-[15px] font-bold">
              {c}
            </span>
          ))}
        </span>
        {children}
      </span>
    </Link>
  );
}

export default async function ExplorerPage() {
  const [{ characters, groupes }, lore] = await Promise.all([
    getWikiData(),
    prisma.loreEvent.findMany({ where: { kind: "EVENT" }, select: { clips: true } }).catch(() => []),
  ]);
  const events = lore.length;
  const clips = lore.reduce((n, e) => n + parseClipInputs(e.clips).length, 0);
  const persos = characters.filter((c) => !c.acteurPrincipalId || c.acteurPrincipalId === c.id);
  const portraits = persos
    .filter((c) => c.imageUrl)
    .sort((a, b) => (b.version?.ordre ?? 0) - (a.version?.ordre ?? 0))
    .slice(0, 4);

  return (
    <main className="flex min-h-[calc(100dvh-4.25rem)] flex-col">
      <Band
        href="/personnages"
        title="Univers"
        text="Tous les personnages et tous les groupes du serveur."
        counts={[`${persos.length} personnages`, `${groupes.length} groupes`]}
        color="#CDB4FF"
      >
        <span aria-hidden className="absolute bottom-0 right-6 hidden items-end gap-3 lg:flex">
          {portraits.map((c, i) => (
            <span
              key={c.id}
              className="block w-28 overflow-hidden rounded-t-md xl:w-32"
              style={{ height: [172, 204, 188, 164][i], background: c.version?.color ?? "#130D1A" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cloudinaryUrl(c.imageUrl!, "w_300,h_480,c_fill,g_face,q_auto")}
                alt=""
                className="h-full w-full object-cover object-top"
              />
            </span>
          ))}
        </span>
      </Band>
      <Band
        href="/explorer/lore"
        title="Lore"
        text="Les événements marquants, dans l’ordre, avec les clips à revoir."
        counts={[`${events} événement${events > 1 ? "s" : ""}`, `${clips} clip${clips > 1 ? "s" : ""}`]}
        color="#F2704F"
      >
        <svg
          aria-hidden
          viewBox="0 0 612 200"
          className="absolute right-6 top-1/2 hidden w-[44%] max-w-153 -translate-y-1/2 lg:block"
        >
          <path d="M0 100H612" stroke="#130D1A" strokeWidth="10" />
          {[
            [67, 25],
            [177, 16],
            [488, 16],
            [579, 25],
          ].map(([x, r]) => (
            <circle key={x} cx={x} cy="100" r={r} fill="#130D1A" />
          ))}
          <circle cx="335" cy="100" r="99" fill="#130D1A" />
          <path d="M306 45V155L396 100Z" fill="#F2704F" />
        </svg>
      </Band>
    </main>
  );
}
