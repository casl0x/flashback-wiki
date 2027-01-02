import SectionTitle from "@/app/_composents/characters/SectionTitle";
import { ETAT_BADGE } from "@/app/_composents/characters/etat-badge";
import { FALLBACK_COLOR } from "@/app/_composents/v3/ui";
import { readable, textOn } from "@/lib/color";
import { cloudinaryUrl, initials, type PlayerVersionRow } from "@/lib/player-page";
import { cn } from "@/lib/utils";
import Link from "next/link";

/** Persos du joueur, version par version, la plus récente d'abord. */
export default function PlayerVersionRows({ rows }: { rows: PlayerVersionRow[] }) {
  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="persos-h" className="flex min-w-0 flex-col gap-6">
      <SectionTitle id="persos-h">Ses personnages</SectionTitle>
      {rows.map((row) => {
        const color = row.version?.color ?? FALLBACK_COLOR;
        return (
          <div
            key={row.key}
            className="grid grid-cols-1 gap-x-6 gap-y-3 border-t-[6px] pt-4 sm:grid-cols-[110px_minmax(0,1fr)]"
            style={{ borderColor: color }}
          >
            <span
              className={cn("font-display leading-none", row.version ? "text-[46px]" : "text-[24px] uppercase")}
              style={{ color: readable(color) }}
              title={row.version?.label}
            >
              {row.version?.id ?? "Sans version"}
            </span>
            <div className={cn("grid min-w-0 grid-cols-1 gap-3", row.characters.length > 1 && "xl:grid-cols-2")}>
              {row.characters.map((c) => (
                <Link
                  key={c.id}
                  href={`/personnages/${c.id}`}
                  className="group flex min-h-28 min-w-0 items-stretch overflow-hidden rounded-md bg-panel text-foreground no-underline hover:bg-raise"
                >
                  <span
                    aria-hidden
                    className="relative flex w-36 flex-none sm:w-44 items-center justify-center overflow-hidden font-display text-[44px]"
                    style={{ background: color, color: textOn(color) }}
                  >
                    {c.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cloudinaryUrl(c.imageUrl, "w_640,h_640,c_limit,q_auto")}
                        alt=""
                        loading="lazy"
                        className={cn("absolute inset-0 h-full w-full object-contain", c.etatVie === "MORT" && "grayscale")}
                      />
                    ) : (
                      initials(c.nom)
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col justify-center gap-1 px-4 py-3">
                    <strong className="display wrap-break-word text-[26px] group-hover:underline">{c.nom}</strong>
                    {c.subtitle && <span className="text-[16px] text-soft">{c.subtitle}</span>}
                    {c.etat !== "EN_VIE" && (
                      <span className={cn("text-[15px] font-bold", ETAT_BADGE[c.etat].className)}>{ETAT_BADGE[c.etat].label}</span>
                    )}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
