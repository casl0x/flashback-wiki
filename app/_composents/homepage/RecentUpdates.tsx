import ChangelogDialog from "@/app/_composents/changelog/ChangelogDialog";
import ChangelogList from "@/app/_composents/changelog/ChangelogList";
import { getChangelogPage, type ChangelogPage } from "@/lib/changelog-feed";

/** Dernières mises à jour du wiki sur l'accueil, avec l'historique complet en fenêtre. */
export default async function RecentUpdates() {
  let page: ChangelogPage;
  try {
    page = await getChangelogPage(0, 8);
  } catch {
    return null;
  }
  if (page.items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 p-4 lg:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-3xl uppercase font-sans">Dernières mises à jour</h2>
        <ChangelogDialog total={page.total} />
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <ChangelogList items={page.items} />
      </div>
    </section>
  );
}
