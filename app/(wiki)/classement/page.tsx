import { btn } from "@/app/_composents/v3/ui";
import ProposeMenu from "@/app/_composents/proposal/ProposeMenu";
import { BADGES_CONFIG } from "@/app/_composents/user/badges";
import { FramedAvatar } from "@/app/_composents/user/FramedAvatar";
import { VersionPill } from "@/app/_composents/user/VersionBadges";
import { BADGE_THRESHOLDS } from "@/lib/badge-thresholds";
import { cardLook, featuredOf, frameOf, titleOf } from "@/lib/cosmetics";
import {
  getLeaderboard,
  getSiteAdmins,
  type LeaderboardEntry,
  type SiteAdmin,
} from "@/lib/public-profile";
import { cn, profileHref } from "@/lib/utils";
import { ChevronDown, User } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Classement des contributeurs – Flashback Wiki",
  description:
    "Les membres qui font vivre le wiki : propositions validées et points.",
};

/** Paliers, du plus haut au plus bas. */
const TIERS = [
  { key: "legend", label: "Légende", color: "#F5B83D" },
  { key: "expert", label: "Expert", color: "#5CC08B" },
  { key: "contributor", label: "Contributeur", color: "#A996FF" },
  { key: "first-step", label: "Débutant", color: "#F2704F" },
] as const;

/** Palier le plus élevé atteint, d'après le total de points. */
function tierOf(points: number) {
  return TIERS.find((t) => points >= BADGE_THRESHOLDS[t.key]) ?? null;
}

/** Chemin vers le palier suivant, en pourcentage (plein une fois Légende). */
function progress(points: number) {
  const next = [...TIERS].reverse().find((t) => points < BADGE_THRESHOLDS[t.key]);
  return next ? Math.max(4, Math.round((points / BADGE_THRESHOLDS[next.key]) * 100)) : 100;
}

const pts = (n: number) => `${n.toLocaleString("fr-FR")} point${n > 1 ? "s" : ""}`;

const PODIUM = {
  1: { color: "#F5B83D", order: "order-2", h: "h-48 sm:h-80" },
  2: { color: "#CDB4FF", order: "order-1", h: "h-40 sm:h-68" },
  3: { color: "#F2704F", order: "order-3", h: "h-36 sm:h-58" },
} as const;

function Avatar({
  e,
  size,
}: {
  e: Pick<LeaderboardEntry, "avatarUrl">;
  size: number;
}) {
  return (
    <span
      className="flex flex-none items-center justify-center overflow-hidden rounded-full bg-raise"
      style={{ width: size, height: size }}
    >
      {e.avatarUrl ? (
        <Image
          src={e.avatarUrl}
          width={size}
          height={size}
          alt=""
          unoptimized
          className="h-full w-full object-cover"
        />
      ) : (
        <User className="h-1/2 w-1/2 text-soft" />
      )}
    </span>
  );
}

function PodiumSpot({ e }: { e: LeaderboardEntry }) {
  const s = PODIUM[e.rank as 1 | 2 | 3] ?? PODIUM[3];
  const title = titleOf(e.profileTitle, e.badges) ?? tierOf(e.points)?.label;
  return (
    <Link
      href={profileHref(e.pseudo)}
      className={cn("group flex min-w-0 flex-1 flex-col items-center gap-4 text-ink no-underline sm:max-w-92", s.order)}
    >
      <FramedAvatar frame={frameOf(e.avatarFrame, e.badges)} ring={5} gap={null}>
        <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-ink bg-raise sm:h-40 sm:w-40">
          {e.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={e.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <User className="h-1/2 w-1/2 text-soft" aria-hidden />
          )}
        </span>
      </FramedAvatar>
      <span
        className={cn("flex w-full flex-col items-center rounded-t-md px-2 pt-4 text-center sm:pt-6", s.h)}
        style={{ background: s.color }}
      >
        <strong className="display max-w-full truncate text-[clamp(22px,4.2vw,56px)] leading-[1.25] group-hover:underline">
          {e.pseudo}
        </strong>
        <span className="text-[15px] font-bold sm:text-[18px]">{pts(e.points)}</span>
        {title && <span className="hidden text-[16px] sm:block">{title}</span>}
        <span aria-label={`Place ${e.rank}`} className="display mt-auto pb-3 text-[clamp(44px,7vw,92px)]">
          {e.rank}
        </span>
      </span>
    </Link>
  );
}

function memberBadges(featuredBadges: string[], owned: string[]) {
  // Vitrine choisie par le membre, sinon tous ses badges.
  const featured = featuredOf(featuredBadges, owned);
  return featured.length
    ? featured.flatMap((k) => BADGES_CONFIG.filter((b) => b.key === k))
    : BADGES_CONFIG.filter((b) => owned.includes(b.key));
}

function Row({ e }: { e: LeaderboardEntry }) {
  const tier = tierOf(e.points);
  const look = cardLook(e.cardStyle, e.badges, e.bannerColor);
  const frame = frameOf(e.avatarFrame, e.badges);
  return (
    <li>
      <Link
        href={profileHref(e.pseudo)}
        className="group relative flex min-h-20 items-center gap-3 overflow-hidden rounded-md bg-panel px-3 py-3 text-foreground no-underline hover:bg-raise sm:gap-4 sm:px-4"
        style={look ? { background: look.background } : undefined}
      >
        {look?.shine && <span aria-hidden className="card-shine pointer-events-none absolute inset-0" />}
        <span className="display w-9 flex-none text-center text-[28px] text-soft">{e.rank}</span>
        <FramedAvatar frame={frame} ring={4} gap={null}>
          <Avatar e={e} size={frame ? 46 : 54} />
        </FramedAvatar>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 text-[17px] font-bold">
            <span className="max-w-full truncate group-hover:underline">{e.pseudo}</span>
            {memberBadges(e.featuredBadges, e.badges).map((b) => (
              <span key={b.key} title={`${b.label}, ${b.description}`} className="text-[15px]">
                {b.icon}
              </span>
            ))}
          </span>
          <span className="text-[15px] text-soft">
            {titleOf(e.profileTitle, e.badges) ?? tier?.label ?? "Pas encore de palier"}
          </span>
          {e.versions.length > 0 && (
            <span className="mt-1 flex flex-wrap gap-1">
              {e.versions.slice(-3).map((v) => (
                <VersionPill key={v.id} version={v} kind="contributor" />
              ))}
            </span>
          )}
        </span>
        <span aria-hidden className="hidden h-3 w-[32%] flex-none overflow-hidden rounded-sm bg-ink sm:block">
          <span
            className="block h-full"
            style={{ width: `${progress(e.points)}%`, background: tier?.color ?? "#F2704F" }}
          />
        </span>
        <strong className="w-22 flex-none text-right text-[16px]">{pts(e.points)}</strong>
      </Link>
    </li>
  );
}

const RULES = [
  [
    "Gagner des points",
    "Une proposition acceptée sur le site rapporte 10 points. L'équipe en attribue aussi pour les contributions faites sur Discord : en général 10 points pour une info et 5 pour une photo.",
  ],
  [
    "Paliers",
    "Ils dépendent du total de points : Débutant dès 10 points, Contributeur à 50, Expert à 150 et Légende à 300.",
  ],
  [
    "Cosmétiques",
    "Chaque palier débloque un cadre photo, un fond de carte et des titres à choisir dans ton profil (onglet Compte). Pendant certaines périodes, comme Noël, une contribution validée fait aussi gagner un badge et un cadre de saison.",
  ],
  [
    "Qui est classé",
    "Les membres qui ont au moins 1 point, un profil public et leurs stats visibles. Les admins du site ne sont pas classés.",
  ],
  [
    "Durée",
    "C'est un classement sur toute la durée du wiki, les points ne sont jamais remis à zéro.",
  ],
  [
    "Mise à jour",
    "Le classement se rafraîchit toutes les 5 minutes environ.",
  ],
] as const;

function Tiers() {
  return (
    <section aria-labelledby="paliers" className="flex flex-col gap-4">
      <h2 id="paliers" className="h2-v3 m-0">
        Les paliers
      </h2>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {[...TIERS].reverse().map((t) => (
          <li
            key={t.key}
            className="flex min-h-14 items-center justify-between gap-3 rounded-md px-4 text-ink"
            style={{ background: t.color }}
          >
            <strong className="display text-[26px]">{t.label}</strong>
            <span className="text-[16px] font-bold">{BADGE_THRESHOLDS[t.key]} points</span>
          </li>
        ))}
      </ul>
      <p className="m-0 text-[17px] leading-relaxed">
        Une proposition acceptée rapporte 10 points. La barre montre le chemin vers le palier suivant.
      </p>
      <div>
        <ProposeMenu label="Gagner des points" className={btn.violet} />
      </div>
      <details className="group rounded-md bg-panel">
        <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between px-4 text-[16px] font-bold [&::-webkit-details-marker]:hidden">
          Toutes les règles
          <ChevronDown className="h-5 w-5 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <dl className="m-0 flex flex-col gap-3 px-4 pb-4 text-[16px] leading-relaxed">
          {RULES.map(([title, text]) => (
            <div key={title}>
              <dt className="font-bold">{title}</dt>
              <dd className="m-0 text-soft">{text}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}

/** Carte d'admin : mêmes cosmétiques que le classement, sans rang ni points. */
function AdminCard({ a }: { a: SiteAdmin }) {
  const look = cardLook(a.cardStyle, a.badges, a.bannerColor);
  const frame = frameOf(a.avatarFrame, a.badges);
  return (
    <li>
      <Link
        href={profileHref(a.pseudo)}
        className="group relative flex min-h-20 items-center gap-4 overflow-hidden rounded-md bg-panel px-4 py-3 text-foreground no-underline hover:bg-raise"
        style={look ? { background: look.background } : undefined}
      >
        {look?.shine && <span aria-hidden className="card-shine pointer-events-none absolute inset-0" />}
        <FramedAvatar frame={frame} ring={4} gap={null}>
          <Avatar e={a} size={frame ? 46 : 54} />
        </FramedAvatar>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 text-[17px] font-bold">
            <span className="truncate group-hover:underline">{a.pseudo}</span>
            {memberBadges(a.featuredBadges, a.badges).map((b) => (
              <span key={b.key} title={`${b.label}, ${b.description}`} className="text-[15px]">
                {b.icon}
              </span>
            ))}
          </span>
          <span className="text-[15px] text-soft">{titleOf(a.profileTitle, a.badges) ?? "Admin"}</span>
        </span>
      </Link>
    </li>
  );
}

/** Les admins, qui ne participent pas au classement. */
function Admins({ admins }: { admins: SiteAdmin[] }) {
  return (
    <section aria-labelledby="admins" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="admins" className="h2-v3 m-0">
          Les admins du site
        </h2>
        <p className="m-0 text-soft">
          Ils gèrent le wiki et ne sont pas classés, pour que le classement reste équitable.
        </p>
      </div>
      <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {admins.map((a) => (
          <AdminCard key={a.pseudo} a={a} />
        ))}
      </ul>
    </section>
  );
}

export default async function ClassementPage() {
  const [entries, admins] = await Promise.all([
    getLeaderboard(),
    // Clerk indisponible : on omet simplement la liste.
    getSiteAdmins().catch(() => [] as SiteAdmin[]),
  ]);
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <main className="wrap-v3 flex flex-col gap-10 pb-16 pt-10">
      <header className="flex flex-col gap-3">
        <h1 className="display m-0 text-[clamp(52px,8vw,112px)]">Classement</h1>
        <p className="m-0 text-[17px] text-soft">Celles et ceux qui font vivre le wiki.</p>
      </header>

      {podium.length > 0 && (
        <section
          aria-label="Podium"
          className="flex items-end justify-center gap-1.5 rounded-md bg-[#4FB0DC] px-3 pt-8 sm:gap-2.5 sm:px-10 sm:pt-12"
        >
          {podium.map((e) => (
            <PodiumSpot key={e.pseudo} e={e} />
          ))}
        </section>
      )}

      <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[1.7fr_1fr]">
        {entries.length === 0 ? (
          <p className="m-0 rounded-md bg-panel px-6 py-12 text-center text-[17px] text-soft">
            Personne n&apos;est encore classé. Propose un ajout sur une fiche pour ouvrir le bal !
          </p>
        ) : (
          <ol start={4} className="m-0 flex list-none flex-col gap-2 p-0">
            {rest.map((e) => (
              <Row key={e.pseudo} e={e} />
            ))}
            {rest.length === 0 && (
              <li className="rounded-md bg-panel px-6 py-10 text-center text-soft">
                La quatrième place est libre.
              </li>
            )}
          </ol>
        )}
        <Tiers />
      </div>

      {admins.length > 0 && <Admins admins={admins} />}
    </main>
  );
}
