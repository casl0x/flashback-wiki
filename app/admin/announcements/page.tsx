import { LinkTabs, PageHeader } from "@/app/_composents/admin/ui";
import { prisma } from "@/lib/db";
import AnnouncementsManager from "./AnnouncementsManager";
import ConversationsManager from "./ConversationsManager";
import SiteUpdates from "./SiteUpdates";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tab?: string; c?: string }> };

const META = {
  annonces:
    "Envoie une notification pop-up publique, ou un message privé à un utilisateur (il pourra y répondre).",
  conversations:
    "Les réponses des membres à tes messages privés. Fermer une conversation la supprime.",
  nouveautes: "Les entrées de la page publique « Mises à jour ».",
};

export default async function AdminAnnouncementsPage({ searchParams }: Props) {
  const { tab: t, c } = await searchParams;
  const tab = t === "nouveautes" ? "nouveautes" : t === "conversations" ? "conversations" : "annonces";
  // Base pas encore migrée (preview) : l'onglet reste accessible, sans compteur.
  const openCount = await prisma.conversation.count().catch(() => undefined);
  return (
    <>
      <PageHeader title="Annonces & nouveautés" meta={META[tab]} />
      <LinkTabs
        tabs={[
          { href: "/admin/announcements", label: "Annonces", active: tab === "annonces" },
          {
            href: "/admin/announcements?tab=conversations",
            label: "Conversations",
            count: openCount || undefined,
            active: tab === "conversations",
          },
          {
            href: "/admin/announcements?tab=nouveautes",
            label: "Nouveautés du site",
            active: tab === "nouveautes",
          },
        ]}
      />
      {tab === "annonces" ? (
        <AnnouncementsManager />
      ) : tab === "conversations" ? (
        <ConversationsManager initialId={c ?? null} />
      ) : (
        <SiteUpdates />
      )}
    </>
  );
}
