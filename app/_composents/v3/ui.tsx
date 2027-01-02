// Briques communes du site (V3) : aplats de couleur, titres d'affiche, portraits encadrés.
import { textOn } from "@/lib/color";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";

/** Couleur de repli quand une fiche n'a pas de version ou un groupe pas de couleur. */
export const FALLBACK_COLOR = "#CDB4FF";

const btnBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-5 text-[16px] font-bold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export const btn = {
  /** Sur fond de couleur. */
  ink: cn(btnBase, "bg-ink text-foreground hover:bg-raise"),
  inkOutline: cn(btnBase, "border-2 border-ink text-ink hover:bg-ink hover:text-foreground"),
  /** Sur fond sombre. */
  violet: cn(btnBase, "bg-violet text-white hover:bg-[#6D28D9]"),
  quiet: cn(btnBase, "bg-raise text-foreground hover:bg-line"),
};

/** Onglet ou pastille de choix : clair quand il est actif. */
export const pick = (on: boolean) =>
  cn(
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-[15px] font-bold no-underline transition-colors",
    on ? "bg-foreground text-ink" : "bg-panel text-foreground hover:bg-raise",
  );

/** Largeur des lettres de la police d'affiche (Anton), en centièmes de la taille ; 50 pour les autres. */
const GLYPHS: Record<string, number> = {
  M: 75, W: 71, "«": 58, "»": 58, "&": 52, E: 41, F: 40, L: 40, T: 40, Z: 41, I: 23, "1": 33,
  " ": 23, "'": 21, "’": 23, ".": 23, "-": 31, "(": 29, ")": 29, '"': 43,
};
const textWidth = (text: string) =>
  [...text.toUpperCase()].reduce((n, ch) => n + (GLYPHS[ch.normalize("NFD")[0]] ?? 50), 0) / 100;

/** Pour 1, 2, 3… lignes : largeur minimale de la colonne (en part de la taille) pour que le titre y tienne. */
function lineWidths(text: string): number[] {
  // Le navigateur coupe aux espaces et après les traits d'union.
  const parts = text.trim().match(/[^\s-]+-*\s*|-+\s*/g) ?? [text];
  const span = (i: number, j: number) => textWidth(parts.slice(i, j).join("").trimEnd());
  // best[j] : plus petite largeur pour les j premiers morceaux, ligne après ligne.
  let best = parts.map((_, j) => span(0, j + 1));
  const out = [best.at(-1)!];
  for (let lines = 2; lines <= Math.min(parts.length, 6); lines++) {
    best = best.map((w, j) => {
      let min = w;
      for (let i = 1; i <= j; i++) min = Math.min(min, Math.max(best[i - 1], span(i, j + 1)));
      return min;
    });
    out.push(best.at(-1)!);
  }
  return out;
}

/**
 * Titre d'affiche qui tient dans sa colonne sans couper un mot, et sans dépasser environ deux lignes de
 * haut à la taille `max` : un nom long passe sur plus de lignes, mais en plus petit. `wide` est la largeur
 * de la colonne sur grand écran, en part de la fenêtre. À poser avec la classe `poster-title`.
 */
export function posterSize(text: string, max = 176, wide = 0.42): CSSProperties {
  const widths = lineWidths(text).map((w) => w * 1.04);
  const fit = (column: number, size: number) => {
    const options = widths.map((w, i) => ({ w, cap: Math.min(size, (size * 2.05) / (i + 1)) }));
    // À taille proche, moins de lignes se lit mieux.
    const score = (o: (typeof options)[number], i: number) => Math.min(o.cap, column / o.w) * 0.92 ** i;
    return options.reduce((a, o, i) => (score(o, i) > score(options[a], a) ? i : a), 0);
  };
  const small = Math.round(max * 0.62);
  const s = fit(343, small);
  const l = fit(wide * 1380, max);
  const cap = (size: number, i: number) => Math.round(Math.min(size, (size * 2.05) / (i + 1)));
  return {
    "--fs": `min(${cap(small, s)}px, ${(88 / widths[s]).toFixed(2)}vw)`,
    "--fl": `min(${cap(max, l)}px, ${((wide * 100) / widths[l]).toFixed(2)}vw, ${Math.round((wide * 1380) / widths[l])}px)`,
  } as CSSProperties;
}

/** Portrait encadré de la couleur donnée ; initiales si la fiche n'a pas de photo. */
export function Portrait({
  nom,
  imageUrl,
  color = FALLBACK_COLOR,
  size = 48,
  round = false,
  gray = false,
  className,
}: {
  nom: string;
  imageUrl: string | null;
  color?: string | null;
  size?: number;
  round?: boolean;
  gray?: boolean;
  className?: string;
}) {
  const bg = color || FALLBACK_COLOR;
  const px = Math.round(size * 2);
  return (
    <span
      aria-hidden
      className={cn(
        "flex flex-none items-center justify-center overflow-hidden font-display uppercase",
        round ? "rounded-full" : "rounded-md",
        className,
      )}
      style={{ width: size, height: size, background: bg, color: textOn(bg), fontSize: size * 0.38 }}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cloudinaryUrl(imageUrl, `w_${px},h_${px},c_fill,g_auto,q_auto`)}
          alt=""
          loading="lazy"
          className={cn("h-full w-full object-cover", gray && "grayscale")}
        />
      ) : (
        initials(nom)
      )}
    </span>
  );
}

/** Étiquette de version (V6, V5…) dans la police d'affiche. */
export function VersionTag({ id, color, className }: { id: string; color?: string | null; className?: string }) {
  return (
    <span
      className={cn("rounded-sm bg-ink px-2 py-1.5 font-display text-[16px] leading-none", className)}
      style={{ color: color || FALLBACK_COLOR }}
    >
      {id}
    </span>
  );
}

/** Affiche d'un perso : photo sur un aplat de la couleur de sa version, nom en dessous. */
export function Poster({
  href,
  nom,
  sub,
  imageUrl,
  versions,
  gray,
  corner,
  className,
  ...rest
}: {
  href?: string;
  nom: string;
  sub?: ReactNode;
  imageUrl: string | null;
  versions: { id: string; color?: string | null }[];
  gray?: boolean;
  corner?: ReactNode;
} & Omit<ComponentProps<"a">, "href">) {
  const main = versions.at(-1);
  const color = main?.color || FALLBACK_COLOR;
  const inner = (
    <>
      <span className="relative block aspect-[5/6] overflow-hidden" style={{ background: color }}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cloudinaryUrl(imageUrl, "w_500,h_600,c_fill,g_auto,q_auto")}
            alt=""
            loading="lazy"
            className={cn(
              "absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 motion-safe:group-hover:scale-[1.04]",
              gray && "grayscale",
            )}
          />
        ) : (
          <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center font-display text-[72px] leading-none"
            style={{ color: textOn(color) }}
          >
            {initials(nom)}
          </span>
        )}
        <span className="absolute left-2.5 right-2.5 top-2.5 flex items-start justify-between gap-2">
          <span className="flex flex-wrap gap-1">
            {versions.map((v) => (
              <VersionTag key={v.id} id={v.id} color={v.color} />
            ))}
          </span>
          {corner}
        </span>
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1.5" style={{ background: color }} />
      </span>
      <span className="flex flex-1 flex-col gap-1 px-3.5 pb-4 pt-3">
        <span className="display wrap-break-word text-[21px] text-foreground">{nom}</span>
        {sub && <span className="line-clamp-2 text-[14px] leading-snug text-soft">{sub}</span>}
      </span>
    </>
  );
  const cls = cn(
    "group flex min-w-0 flex-col overflow-hidden rounded-md bg-panel text-foreground no-underline",
    className,
  );
  return href ? (
    <Link href={href} className={cls} {...rest}>
      {inner}
    </Link>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

/** Retour vers Explorer + bascule Univers / Lore, en haut des deux pages. */
export function ExplorerSwitch({ active }: { active: "univers" | "lore" }) {
  const items = [
    { id: "univers", href: "/personnages", label: "Univers" },
    { id: "lore", href: "/explorer/lore", label: "Lore" },
  ] as const;
  return (
    <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-2">
      <Link href="/explorer" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-foreground no-underline">
        <ChevronLeft className="h-5 w-5" aria-hidden />
        Explorer
      </Link>
      <nav aria-label="Explorer" className="flex gap-1.5">
        {items.map((i) => (
          <Link
            key={i.id}
            href={i.href}
            aria-current={i.id === active ? "page" : undefined}
            className={cn(pick(false), i.id === active && "bg-lilac text-ink hover:bg-lilac")}
          >
            {i.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
