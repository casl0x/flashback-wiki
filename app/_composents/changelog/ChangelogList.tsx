import { anton } from "@/lib/fonts";
import { CHANGELOG_STYLE } from "@/lib/admin/format";
import type { ChangelogItem } from "@/lib/changelog-feed";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";
import Link from "next/link";

const KIND: Record<string, string> = {
  add_global: "Nouveau perso",
  edit_info: "Fiche modifiée",
  add_relation: "Nouvelle relation",
  edit_relation: "Relation modifiée",
  add_lieu: "Lieu ajouté",
  edit_lieu: "Lieu modifié",
  version: "Nouvelle version",
  add_groupe: "Nouveau groupe",
  edit_groupe: "Groupe modifié",
  delete_groupe: "Groupe retiré",
  add_lore: "Lore ajouté",
  edit_lore: "Lore modifié",
  delete_lore: "Lore retiré",
};

// Les suppressions ressortent en rouge, quelle que soit la catégorie.
const DELETE_COLOR = "#F87171";

const TZ = "Europe/Paris";
const keyFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: TZ });
const dayNum = new Intl.DateTimeFormat("fr-FR", { day: "numeric", timeZone: TZ });
const monthFmt = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: TZ });
const yearFmt = new Intl.DateTimeFormat("fr-FR", { year: "numeric", timeZone: TZ });
const fullFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: TZ });

/** Regroupe les entrées par jour (ordre conservé). */
function byDay(items: ChangelogItem[]) {
  const days: { key: string; date: Date; items: ChangelogItem[] }[] = [];
  for (const it of items) {
    const date = new Date(it.createdAt);
    const key = keyFmt.format(date);
    const last = days.at(-1);
    if (last?.key === key) last.items.push(it);
    else days.push({ key, date, items: [it] });
  }
  return days;
}

function Entry({ item }: { item: ChangelogItem }) {
  if (item.type === "site") {
    return (
      <li className="relative">
        <span
          aria-hidden
          className="absolute -left-[21px] top-3 flex h-3 w-3 items-center justify-center rounded-full bg-primary ring-4 ring-card"
        />
        <div className="rounded-lg border border-border-accent bg-accent-bg p-3">
          <p className="m-0 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-accent-light">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Le site
          </p>
          <p className="m-0 mt-1 font-bold text-foreground">{item.label}</p>
          {item.detail && (
            <p className="m-0 mt-0.5 whitespace-pre-line text-sm text-text-secondary">
              {item.detail}
            </p>
          )}
        </div>
      </li>
    );
  }

  const removed = item.detail === "Personnage supprimé";
  const kind = removed ? "Perso retiré" : (KIND[item.type] ?? item.type);
  const color =
    removed || item.type.startsWith("delete_")
      ? DELETE_COLOR
      : (CHANGELOG_STYLE[item.type]?.color ?? "#A3A8B3");
  const extra = removed ? null : item.detail;

  return (
    <li className="relative">
      <span
        aria-hidden
        className="absolute -left-[19px] top-[9px] h-2 w-2 rounded-full ring-4 ring-card"
        style={{ backgroundColor: color }}
      />
      <p className="m-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-6">
        <span
          className="rounded-sm px-1.5 text-[10px] font-bold uppercase leading-5 tracking-widest"
          style={{ backgroundColor: `${color}1f`, color }}
        >
          {kind}
        </span>
        {item.href ? (
          <Link
            href={item.href}
            className="font-bold text-foreground underline-offset-4 hover:underline"
          >
            {item.label}
          </Link>
        ) : (
          <span className="font-bold text-foreground">{item.label}</span>
        )}
        {extra && <span className="text-sm text-muted-foreground">{extra}</span>}
      </p>
    </li>
  );
}

/** Historique du wiki en frise : la date à gauche, les entrées du jour le long d'un fil. */
export default function ChangelogList({
  items,
  stickyDays = false,
}: {
  items: ChangelogItem[];
  stickyDays?: boolean;
}) {
  const thisYear = yearFmt.format(new Date());
  return (
    <div className="flex flex-col gap-6">
      {byDay(items).map((g) => {
        const year = yearFmt.format(g.date);
        return (
          <section
            key={g.key}
            aria-label={fullFmt.format(g.date)}
            className="grid grid-cols-[3.5rem_1fr] gap-4"
          >
            <div className={cn("text-center", stickyDays && "sticky top-0 self-start")}>
              <p className={cn(anton.className, "m-0 text-4xl leading-none text-foreground")}>
                {dayNum.format(g.date)}
              </p>
              <p className="m-0 mt-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                {monthFmt.format(g.date).replace(".", "")}
              </p>
              {year !== thisYear && (
                <p className="m-0 text-[11px] text-text-faint">{year}</p>
              )}
            </div>
            <ol className="m-0 flex list-none flex-col gap-2.5 border-l border-border-mid py-1 pl-4">
              {g.items.map((it) => (
                <Entry key={it.id} item={it} />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
