"use client";

import { btn } from "@/app/_composents/v3/ui";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { textOn } from "@/lib/color";
import type { HomeVersion } from "@/lib/home";
import { cn } from "@/lib/utils";
import { Rewind } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/** Trois persos du tirage, d'après trois nombres au hasard. */
function pick(pool: HomeVersion["faces"], seeds: number[]) {
  const rest = [...pool];
  return seeds.flatMap((s) => rest.splice(Math.floor(s * rest.length), 1));
}

/** Haut de l'accueil : une version en grand, et « Rembobiner » pour passer aux autres. */
export default function HomeHero({ versions }: { versions: HomeVersion[] }) {
  const [id, setId] = useState(() => (versions.find((v) => v.enCours) ?? versions.at(-1))?.id);
  // La page est en cache, donc la même pour tout le monde : le choix des persos se fait dans le navigateur.
  // Avant ça, les cadres sont déjà en place, vides, pour que rien ne bouge.
  const [seeds] = useState(() => [Math.random(), Math.random(), Math.random()]);
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const cur = versions.find((v) => v.id === id);
  if (!cur) {
    return (
      <section className="bg-lilac text-ink">
        <div className="wrap-v3 py-16">
          <h1 className="display text-[clamp(46px,6.2vw,92px)]">Tous les visages de Flashback WL</h1>
        </div>
      </section>
    );
  }
  const fg = textOn(cur.color);
  const dark = fg === "#130D1A";
  const faces = pick(cur.faces, seeds);

  return (
    <>
      <section
        aria-label="La version affichée"
        className="overflow-hidden transition-colors duration-300"
        style={{ background: cur.color, color: fg }}
      >
        <div className="wrap-v3 flex flex-col gap-x-6 lg:flex-row lg:items-stretch">
          <div className="relative z-10 flex min-w-0 flex-col justify-center gap-5 pb-2 pt-10 sm:gap-6 lg:w-[43%] lg:py-16">
            <h1 className="display text-[clamp(46px,6.2vw,92px)]">Tous les visages de Flashback WL</h1>
            <p className="m-0 max-w-110 text-[17px] font-medium leading-snug sm:text-[19px]">
              {cur.description?.trim() ||
                "Les persos, leurs groupes et leurs histoires, mis à jour par la communauté."}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href={`/personnages?version=${encodeURIComponent(cur.id)}`} className={btn.ink}>
                Voir les persos de la {cur.id}
              </Link>
              <Link
                href={`/explorer/lore?v=${encodeURIComponent(cur.id)}`}
                className={cn(btn.inkOutline, !dark && "border-white text-white")}
              >
                Suivre son histoire
              </Link>
            </div>
          </div>
          <div className="relative min-h-90 flex-1 sm:min-h-125 lg:min-h-145">
            <div
              aria-hidden
              className="absolute inset-x-0 top-0 text-center font-display text-[clamp(240px,35vw,500px)] leading-[1.12] lg:top-1"
            >
              {cur.id}
            </div>
            {/* Photos entières : une grande et deux petites à côté, en cadres horizontaux. */}
            <div
              className={cn(
                "absolute inset-x-0 bottom-0 grid gap-2 sm:gap-2.5",
                faces.length === 3 ? "grid-cols-[1.75fr_1fr]" : faces.length === 2 && "grid-cols-2",
              )}
            >
              {faces.map((f, i) => {
                const big = faces.length !== 2 && i === 0;
                const frame = cn(
                  "group flex min-w-0 flex-col overflow-hidden rounded-t-md bg-ink text-foreground no-underline",
                  faces.length === 3 && (i === 0 ? "row-span-2" : i === 1 && "rounded-b-md"),
                );
                const photo = cn("relative block w-full flex-1", !(faces.length === 3 && i === 0) && "aspect-video");
                const style = { background: `color-mix(in srgb, ${cur.color} 60%, #130d1a)` };
                if (!ready) {
                  return (
                    <span key={i} aria-hidden className={frame}>
                      <span className={photo} style={style} />
                      <span className="h-9 sm:h-10" />
                    </span>
                  );
                }
                return (
                  <Link key={f.id} href={`/personnages/${f.id}`} className={frame}>
                    <span className={photo} style={style}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cloudinaryUrl(f.imageUrl, big ? "w_1000,h_800,c_limit,q_auto" : "w_640,h_640,c_limit,q_auto")}
                        alt=""
                        className="absolute inset-0 h-full w-full object-contain"
                      />
                    </span>
                    <span className="h-9 flex-none truncate px-2.5 text-[14px] font-bold leading-9 group-hover:underline sm:h-10 sm:px-3 sm:text-[16px] sm:leading-10">
                      {f.nom}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      <section aria-label="Rembobiner" className="bg-deep">
        <div className="wrap-v3 flex flex-col gap-3 py-5 lg:flex-row lg:items-center lg:gap-6">
          <span className="flex items-center gap-2.5 text-[17px] font-bold">
            <Rewind className="h-5 w-5 fill-current" aria-hidden />
            Rembobiner
          </span>
          <div className="grid flex-1 grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-1.5">
            {versions.map((v) => {
              const on = v.id === cur.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setId(v.id)}
                  aria-pressed={on}
                  className="min-h-16 cursor-pointer rounded-b-sm border-t-[6px] bg-panel px-3 pb-2.5 pt-2 text-left transition-colors hover:bg-raise"
                  style={{
                    borderTopColor: v.color,
                    ...(on ? { background: v.color, color: textOn(v.color) } : {}),
                  }}
                >
                  <span className="block font-display text-[24px] leading-[1.1]">{v.id}</span>
                  <span className="text-[13px] font-semibold">
                    {v.count} perso{v.count > 1 ? "s" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
