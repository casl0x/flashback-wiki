import { LinkTabs, PageHeader } from "@/app/_composents/admin/ui";
import AnnouncementsManager from "./AnnouncementsManager";
import SiteUpdates from "./SiteUpdates";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tab?: string }> };

export default async function AdminAnnouncementsPage({ searchParams }: Props) {
  const { tab: t } = await searchParams;
  const tab = t === "nouveautes" ? "nouveautes" : "annonces";
  return (
    <>
      <PageHeader
        title="Annonces & nouveautés"
        meta={
          tab === "annonces"
            ? "Envoie une notification pop-up publique, ou un message privé à un seul utilisateur."
            : "Les entrées de la page publique « Mises à jour »."
        }
      />
      <LinkTabs
        tabs={[
          { href: "/admin/announcements", label: "Annonces", active: tab === "annonces" },
          {
            href: "/admin/announcements?tab=nouveautes",
            label: "Nouveautés du site",
            active: tab === "nouveautes",
          },
        ]}
      />
      {tab === "annonces" ? <AnnouncementsManager /> : <SiteUpdates />}
    </>
  );
}
