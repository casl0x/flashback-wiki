import {
  ButtonLink,
  Empty,
  LinkTabs,
  PageHeader,
  TextInput,
} from "@/app/_composents/admin/ui";
import { shortDate } from "@/lib/admin/format";
import { displayNames } from "@/lib/admin/moderation";
import { levelFromRole } from "@/lib/admin/permissions";
import { prisma } from "@/lib/db";
import { profileHref } from "@/lib/utils";
import { clerkClient } from "@clerk/nextjs/server";
import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { redirect } from "next/navigation";
import DiscordResyncButton from "./DiscordResyncButton";
import BadgeButton from "./BadgeButton";
import PointsButton from "./PointsButton";
import RecomputeBadgesButton from "./RecomputeBadgesButton";
import StatsTab from "./StatsTab";

export const dynamic = "force-dynamic";
const PER_PAGE = 30;

const CREATOR_TYPE_LABELS: Record<string, string> = {
  ARTISTE: "Artiste",
  EDITEUR: "Éditeur",
  BESTOF: "Best-of",
};

type Props = {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    filtre?: string;
    page?: string;
  }>;
};

async function loadAdmins() {
  const orgId = process.env.NEXT_PUBLIC_CLERK_ADMIN_ORG_ID;
  if (!orgId) return null;
  try {
    const client = await clerkClient();
    const { data } = await client.organizations.getOrganizationMembershipList({
      organizationId: orgId,
      limit: 100,
    });
    // Pseudo du profil wiki en priorité, nom Clerk en repli.
    const pseudos = new Map(
      (
        await prisma.userProfile.findMany({
          where: {
            clerkUserId: {
              in: data.map((m) => m.publicUserData?.userId).filter((x): x is string => !!x),
            },
          },
          select: { clerkUserId: true, pseudo: true },
        })
      ).map((p) => [p.clerkUserId, p.pseudo]),
    );
    return data.map((m) => ({
      id: m.id,
      name: m.publicUserData?.identifier ?? "Admin",
      username:
        (m.publicUserData?.userId && pseudos.get(m.publicUserData.userId)) ||
        [m.publicUserData?.firstName, m.publicUserData?.lastName]
          .filter(Boolean)
          .join(" ") ||
        null,
      imageUrl: m.publicUserData?.imageUrl ?? null,
      since: new Date(m.createdAt).toISOString(),
      // Même règle que l'accès à l'admin : org:admin = admin complet, tout autre rôle = éditeur.
      level: levelFromRole(m.role),
    }));
  } catch {
    return null;
  }
}

export default async function AdminUsers({ searchParams }: Props) {
  const sp = await searchParams;
  // Les mises à jour du site ont rejoint la page Annonces.
  if (sp.tab === "maj") redirect("/admin/announcements?tab=nouveautes");
  const tab = sp.tab === "admins" || sp.tab === "stats" ? sp.tab : "membres";
  const page = Math.max(1, Number(sp.page) || 1);
  const [memberCount, adminsForCount] = await Promise.all([
    prisma.userProfile.count(),
    tab === "admins" ? loadAdmins() : null,
  ]);

  let body: React.ReactNode = null;

  if (tab === "membres") {
    const and: Prisma.UserProfileWhereInput[] = [];
    if (sp.q?.trim())
      and.push({ pseudo: { contains: sp.q.trim(), mode: "insensitive" } });
    if (sp.filtre === "createurs")
      and.push({ creatorRoles: { some: { status: "approved" } } });
    if (sp.filtre === "joueur") and.push({ playerId: { not: null } });
    if (sp.filtre === "onboarding") and.push({ onboardingComplete: false });
    const where = and.length ? { AND: and } : {};
    const [total, rows] = await Promise.all([
      prisma.userProfile.count({ where }),
      prisma.userProfile.findMany({
        where,
        orderBy: [{ totalPoints: "desc" }, { createdAt: "asc" }],
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
        include: {
          player: { select: { id: true, pseudo: true } },
          creatorRoles: {
            where: { status: "approved" },
            select: { type: true },
          },
          customBadges: { select: { badgeId: true } },
        },
      }),
    ]);
    const customBadges = await prisma.customBadge.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, label: true, description: true, icon: true, color: true },
    });
    const characterOptions = await prisma.character.findMany({
      orderBy: { nom: "asc" },
      select: { id: true, nom: true },
    });
    const names = await displayNames(
      rows.filter((r) => !r.pseudo).map((r) => r.clerkUserId),
    );
    const pages = Math.max(1, Math.ceil(total / PER_PAGE));
    const qs = (p: number) =>
      `?${new URLSearchParams({ tab, ...(sp.q ? { q: sp.q } : {}), ...(sp.filtre ? { filtre: sp.filtre } : {}), page: String(p) })}`;

    body = (
      <>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-start [&_button]:w-full sm:[&_button]:w-auto">
          <ButtonLink href="/admin/badges">Gérer les badges personnalisés</ButtonLink>
          <RecomputeBadgesButton />
          <DiscordResyncButton />
        </div>
        <form role="search" className="flex flex-wrap gap-2.5">
          <input type="hidden" name="tab" value="membres" />
          <TextInput
            name="q"
            defaultValue={sp.q}
            placeholder="Rechercher un pseudo…"
            aria-label="Rechercher un membre"
            className="flex-[1_1_100%] sm:max-w-90 sm:flex-[1_1_240px]"
          />
          <select
            name="filtre"
            defaultValue={sp.filtre ?? ""}
            aria-label="Filtrer"
            className="min-h-10 min-w-0 flex-1 rounded-md border border-[#4D3F63] bg-[#0B0710] px-2.5 text-foreground sm:flex-none"
          >
            <option value="">Tous</option>
            <option value="createurs">Créateurs</option>
            <option value="joueur">Joueur lié</option>
            <option value="onboarding">Onboarding non terminé</option>
          </select>
          <button
            type="submit"
            className="min-h-10 rounded-md bg-raise px-4 font-bold hover:bg-[#332845]"
          >
            Filtrer
          </button>
        </form>
        {/* Mobile : une carte par membre au lieu du tableau large. */}
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0 md:hidden">
          {rows.length === 0 && (
            <li className="rounded-md border border-line bg-panel px-3 py-8 text-center text-soft">
              Aucun membre.
            </li>
          )}
          {rows.map((u) => {
            const name = u.pseudo ?? names.get(u.clerkUserId) ?? "Utilisateur";
            return (
              <li
                key={u.id}
                className="flex flex-col gap-2.5 rounded-md border border-line bg-panel p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 flex-col">
                    {u.pseudo && u.profilePublic ? (
                      <Link
                        href={profileHref(u.pseudo)}
                        target="_blank"
                        className="truncate font-semibold hover:text-lilac underline-offset-4 hover:underline focus-visible:underline hover:text-foreground"
                      >
                        {u.pseudo}
                      </Link>
                    ) : (
                      <span className="truncate font-semibold">{name}</span>
                    )}
                    <span className="text-[14px] text-soft">
                      Inscrit le {shortDate(u.createdAt)}
                      {!(u.pseudo && u.profilePublic) &&
                        (u.pseudo ? ", profil masqué" : ", pas de profil public")}
                    </span>
                  </span>
                  <span className="flex-none text-right">
                    <span className="block text-[18px] font-bold leading-tight tabular-nums">
                      {u.totalPoints}
                    </span>
                    <span className="text-[14px] text-soft">
                      pts, {u.acceptedCount} ajout{u.acceptedCount > 1 ? "s" : ""}
                    </span>
                  </span>
                </div>
                {(u.badges.length > 0 || u.creatorRoles.length > 0 || u.player) && (
                  <div className="flex flex-wrap gap-1.5 text-[14px]">
                    {u.player && (
                      <Link
                        href={`/admin/players/${u.player.id}`}
                        className="rounded-full bg-[#221A33] px-2 py-0.5 font-semibold text-[#C9A8FF]"
                      >
                        Joueur : {u.player.pseudo}
                      </Link>
                    )}
                    {u.creatorRoles.map((r) => (
                      <span
                        key={r.type}
                        className="rounded-full bg-[#2A2113] px-2 py-0.5 font-semibold text-[#F6B26B]"
                      >
                        {CREATOR_TYPE_LABELS[r.type] ?? r.type}
                      </span>
                    ))}
                    {u.badges.map((b) => (
                      <span key={b} className="rounded-full bg-raise px-2 py-0.5 text-[#D6CBE6]">
                        {b}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 [&>*]:flex-1">
                  <BadgeButton
                    userProfileId={u.id}
                    clerkUserId={u.clerkUserId}
                    name={name}
                    badges={customBadges}
                    ownedIds={u.customBadges.map((b) => b.badgeId)}
                  />
                  <PointsButton userProfileId={u.id} name={name} characters={characterOptions} />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="relative hidden overflow-x-auto rounded-md border border-line md:block">
          <table className="w-full min-w-190 border-collapse text-left">
            <thead>
              <tr className="bg-[#251C33] text-[14px] text-soft">
                <th scope="col" className="px-3 py-2.5">
                  Pseudo
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Points
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Ajouts validés
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Badges
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Créateur
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Joueur lié
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Inscrit
                </th>
                <th scope="col" className="px-3 py-2.5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="bg-panel px-3 py-8 text-center text-soft"
                  >
                    Aucun membre.
                  </td>
                </tr>
              )}
              {rows.map((u) => (
                <tr
                  key={u.id}
                  className="border-t border-line bg-panel"
                >
                  <td className="px-3 py-2.5 font-semibold">
                    {u.pseudo && u.profilePublic ? (
                      <Link
                        href={profileHref(u.pseudo)}
                        target="_blank"
                        title="Voir son profil public"
                        className="hover:text-lilac underline-offset-4 hover:underline focus-visible:underline hover:text-foreground"
                      >
                        {u.pseudo}
                      </Link>
                    ) : (
                      <>
                        {u.pseudo ?? names.get(u.clerkUserId) ?? "Utilisateur"}
                        <span className="ml-2 text-[14px] font-normal text-[#9486AB]">
                          {u.pseudo ? "profil masqué" : "pas de profil public"}
                        </span>
                      </>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-[#D6CBE6]">
                    {u.totalPoints}
                  </td>
                  <td className="px-3 py-2.5 text-[#D6CBE6]">
                    {u.acceptedCount}
                  </td>
                  <td className="px-3 py-2.5 text-soft">
                    {u.badges.length ? u.badges.join(", ") : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-[#F6B26B]">
                    {u.creatorRoles.length ? (
                      u.creatorRoles
                        .map((r) => CREATOR_TYPE_LABELS[r.type] ?? r.type)
                        .join(", ")
                    ) : (
                      <span className="text-[#9486AB]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    {u.player ? (
                      <Link
                        href={`/admin/players/${u.player.id}`}
                        className="text-[#C9A8FF] underline-offset-4 hover:underline focus-visible:underline hover:text-foreground"
                      >
                        {u.player.pseudo}
                      </Link>
                    ) : (
                      <span className="text-[#9486AB]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-soft">
                    {shortDate(u.createdAt)}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-2">
                      <BadgeButton
                        userProfileId={u.id}
                        clerkUserId={u.clerkUserId}
                        name={u.pseudo ?? names.get(u.clerkUserId) ?? "Utilisateur"}
                        badges={customBadges}
                        ownedIds={u.customBadges.map((b) => b.badgeId)}
                      />
                      <PointsButton
                        userProfileId={u.id}
                        name={u.pseudo ?? names.get(u.clerkUserId) ?? "Utilisateur"}
                        characters={characterOptions}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav
          aria-label="Pagination"
          className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-soft"
        >
          <span>
            {total} membre{total > 1 ? "s" : ""}, page {page} sur {pages}
          </span>
          <span className="flex gap-2">
            {page > 1 && (
              <ButtonLink href={qs(page - 1)}>← Précédent</ButtonLink>
            )}
            {page < pages && (
              <ButtonLink href={qs(page + 1)}>Suivant</ButtonLink>
            )}
          </span>
        </nav>
      </>
    );
  } else if (tab === "stats") {
    body = <StatsTab />;
  } else if (tab === "admins") {
    const admins = adminsForCount;
    body = (
      <div className="flex flex-col gap-4">
        <p className="m-0 rounded-md border border-[#4A2E80] bg-[#2B1A4D] px-4 py-3.5 text-[#E6DAFF]">
          Les admins et éditeurs sont les membres de l’organisation Clerk du
          wiki. Le rôle Admin de l’organisation donne tous les droits ; les
          autres membres sont éditeurs (accès limité). Pour en ajouter, en
          retirer ou changer un rôle, passe par Clerk.
        </p>
        {admins === null ? (
          <Empty>
            Impossible de lire l’organisation Clerk (variable
            NEXT_PUBLIC_CLERK_ADMIN_ORG_ID ou accès Clerk).
          </Empty>
        ) : (
          <div className="overflow-hidden rounded-md border border-line">
            {admins.map((a) => (
              <div
                key={a.id}
                className="flex items-center gap-3 border-b border-line bg-panel p-3 last:border-b-0"
              >
                {a.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={a.imageUrl}
                    alt=""
                    className="h-9 w-9 flex-none rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[#332845] text-[14px] font-bold">
                    {a.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{a.username ?? a.name}</span>
                  <span className="truncate text-[14px] text-soft">{a.name}</span>
                  <span className="text-[14px] text-[#9486AB]">
                    Membre depuis le {shortDate(a.since)}
                  </span>
                </span>
                {a.level === "admin" ? (
                  <span className="flex-none rounded-full bg-[#2A2113] px-2 py-px text-[14px] font-bold text-[#F6B26B]">
                    Admin
                  </span>
                ) : (
                  <span className="flex-none rounded-full bg-[#2B1A4D] px-2 py-px text-[14px] font-bold text-lilac">
                    Éditeur
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        <a
          href="https://dashboard.clerk.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-violet px-4 font-bold text-white hover:bg-[#6D28D9] sm:self-start"
        >
          Gérer les admins dans Clerk
        </a>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Membres & accès"
        meta={`${memberCount} compte${memberCount > 1 ? "s" : ""}`}
      />
      <LinkTabs
        tabs={[
          { href: "/admin/users", label: "Membres", active: tab === "membres" },
          {
            href: "/admin/users?tab=admins",
            label: "Admins",
            active: tab === "admins",
          },
          {
            href: "/admin/users?tab=stats",
            label: "Stats",
            active: tab === "stats",
          },
        ]}
      />
      {body}
    </>
  );
}
