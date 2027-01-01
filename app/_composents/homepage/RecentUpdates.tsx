import { Portrait } from "@/app/_composents/v3/ui";
import { CHANGELOG_STYLE } from "@/lib/admin/format";
import { getChangelogPage, type ChangelogItem } from "@/lib/changelog-feed";
import { prisma } from "@/lib/db";
import { versionRank } from "@/lib/version-rank";
import Link from "next/link";

const QUOI: Record<string, string> = {
  add_global: "rejoint le wiki",
  edit_info: "a une fiche mise à jour",
  add_relation: "a un nouveau lien",
  edit_relation: "a un lien mis à jour",
  add_lieu: "a un lieu sur la carte",
  edit_lieu: "change de lieu sur la carte",
  version: "arrive sur le wiki",
  add_groupe: "rejoint les groupes",
  edit_groupe: "a une page mise à jour",
  delete_groupe: "quitte le wiki",
  add_lore: "entre dans le lore",
  edit_lore: "est mis à jour dans le lore",
  delete_lore: "quitte le lore",
};

const day = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "Europe/Paris" }).format(d);

/** « il y a 2 h », « hier », « lundi », puis la date. */
function when(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const min = Math.round((now.getTime() - d.getTime()) / 60000);
  if (min < 2) return "à l’instant";
  if (min < 60) return `il y a ${min} min`;
  if (day(d) === day(now)) return `il y a ${Math.round(min / 60)} h`;
  if (day(d) === day(new Date(now.getTime() - 86400000))) return "hier";
  const opts: Intl.DateTimeFormatOptions =
    min < 6 * 1440 ? { weekday: "long" } : { day: "numeric", month: "short" };
  return new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "Europe/Paris" }).format(d);
}

/** Photo et couleur de version des persos cités. */
async function facesOf(items: ChangelogItem[]) {
  const ids = [...new Set(items.map((i) => i.href?.match(/^\/personnages\/(.+)$/)?.[1]).filter((x): x is string => !!x))];
  if (ids.length === 0) return new Map<string, { imageUrl: string | null; color: string | null }>();
  const rows = await prisma.character.findMany({
    where: { id: { in: ids } },
    select: { id: true, imageUrl: true, versions: { select: { id: true, color: true } } },
  });
  return new Map(
    rows.map((r) => [
      `/personnages/${r.id}`,
      {
        imageUrl: r.imageUrl,
        color: [...r.versions].sort((a, b) => versionRank(a.id) - versionRank(b.id)).at(-1)?.color ?? null,
      },
    ]),
  );
}

/** Dernières mises à jour du wiki sur l'accueil. */
export default async function RecentUpdates() {
  let items: ChangelogItem[];
  let faces: Awaited<ReturnType<typeof facesOf>>;
  try {
    items = (await getChangelogPage(0, 7)).items;
    faces = await facesOf(items);
  } catch {
    return null;
  }
  if (items.length === 0) return <p className="m-0 text-soft">Rien de neuf pour l’instant.</p>;

  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {items.map((i) => {
        const face = i.href ? faces.get(i.href) : undefined;
        const quoi = i.detail === "Personnage supprimé" ? "quitte le wiki" : (QUOI[i.type] ?? "a changé");
        return (
          <li key={i.id} className="flex items-center gap-4 border-b border-line py-3">
            <Portrait
              nom={i.label}
              imageUrl={face?.imageUrl ?? null}
              color={face?.color ?? CHANGELOG_STYLE[i.type]?.color}
              size={44}
            />
            <span className="min-w-0 flex-1">
              {i.href ? (
                <Link href={i.href} className="font-bold text-foreground underline-offset-4 hover:underline">
                  {i.label}
                </Link>
              ) : (
                <strong>{i.label}</strong>
              )}
              <span className="text-soft"> {quoi}</span>
            </span>
            <span className="flex-none text-[14px] text-soft">{when(i.createdAt)}</span>
          </li>
        );
      })}
    </ul>
  );
}
