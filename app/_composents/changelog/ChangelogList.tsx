import { CHANGELOG_STYLE } from "@/lib/admin/format";
import type { ChangelogItem } from "@/lib/changelog-feed";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  Gamepad2,
  Layers,
  Link2,
  MapPin,
  Pencil,
  Trash2,
  UserPen,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

const KIND: Record<string, { text: string; icon: LucideIcon }> = {
  add_global: { text: "Nouveau personnage", icon: UserPlus },
  edit_info: { text: "Fiche modifiée", icon: UserPen },
  add_relation: { text: "Nouvelle relation", icon: Link2 },
  edit_relation: { text: "Relation modifiée", icon: Link2 },
  add_lieu: { text: "Lieu ajouté", icon: MapPin },
  edit_lieu: { text: "Lieu modifié", icon: MapPin },
  version: { text: "Nouvelle version", icon: Layers },
  add_player: { text: "Nouveau joueur", icon: Gamepad2 },
  edit_player: { text: "Joueur modifié", icon: Gamepad2 },
  delete_player: { text: "Joueur retiré", icon: Trash2 },
  add_groupe: { text: "Nouveau groupe", icon: Users },
  edit_groupe: { text: "Groupe modifié", icon: Users },
  delete_groupe: { text: "Groupe retiré", icon: Trash2 },
  add_lore: { text: "Lore ajouté", icon: BookOpen },
  edit_lore: { text: "Lore modifié", icon: BookOpen },
  delete_lore: { text: "Lore retiré", icon: Trash2 },
};

const REMOVED = { text: "Personnage retiré", icon: Trash2 };

// Les suppressions ressortent en rouge, quelle que soit la catégorie.
const DELETE_COLOR = "#F87171";

const dayFmt = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** Regroupe les entrées par jour (ordre conservé). */
function byDay(items: ChangelogItem[]) {
  const days: { day: string; items: ChangelogItem[] }[] = [];
  for (const it of items) {
    const day = dayFmt.format(new Date(it.createdAt));
    const last = days.at(-1);
    if (last?.day === day) last.items.push(it);
    else days.push({ day, items: [it] });
  }
  return days;
}

function Row({ item }: { item: ChangelogItem }) {
  const removed = item.detail === "Personnage supprimé";
  const kind = removed ? REMOVED : (KIND[item.type] ?? { text: item.type, icon: Pencil });
  const color =
    removed || item.type.startsWith("delete_")
      ? DELETE_COLOR
      : (CHANGELOG_STYLE[item.type]?.color ?? "#A3A8B3");
  const Icon = kind.icon;
  const extra = removed ? null : item.detail;

  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <span
        aria-hidden
        className="flex h-8 w-8 flex-none items-center justify-center rounded-md"
        style={{ backgroundColor: `${color}22`, color }}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        {item.href ? (
          <Link
            href={item.href}
            className="truncate font-bold text-foreground underline-offset-4 hover:underline"
          >
            {item.label}
          </Link>
        ) : (
          <span className="truncate font-bold text-foreground">{item.label}</span>
        )}
        <span className="truncate text-sm text-muted-foreground sm:text-right">
          {kind.text}
          {extra && <span className="text-text-faint"> · {extra}</span>}
        </span>
      </span>
    </li>
  );
}

/** Liste de l'historique du wiki, groupée par jour. */
export default function ChangelogList({
  items,
  stickyDays = false,
}: {
  items: ChangelogItem[];
  stickyDays?: boolean;
}) {
  return (
    <div className="flex flex-col">
      {byDay(items).map((g) => (
        <section key={g.day} aria-label={g.day}>
          <h3
            className={cn(
              "m-0 border-b border-border bg-muted px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-text-secondary",
              stickyDays && "sticky top-0 z-10",
            )}
          >
            {g.day}
          </h3>
          <ol className="m-0 list-none divide-y divide-border p-0">
            {g.items.map((it) => (
              <Row key={it.id} item={it} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
