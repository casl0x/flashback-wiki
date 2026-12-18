import { BADGES_CONFIG } from "@/app/_composents/user/badges";
import { FramedAvatar } from "@/app/_composents/user/FramedAvatar";
import { VersionPill } from "@/app/_composents/user/VersionBadges";
import { BADGE_THRESHOLDS } from "@/lib/badge-thresholds";
import { cardLook, featuredOf, frameOf, titleColor, titleOf } from "@/lib/cosmetics";
import { anton } from "@/lib/fonts";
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

/** Palier le plus élevé atteint, d'après le total de points. */
const TIERS = [
  { key: "legend", label: "Légende", color: "#F6C453" },
  { key: "expert", label: "Expert", color: "#34D399" },
  { key: "contributor", label: "Contributeur", color: "#9D93F5" },
  { key: "first-step", label: "Débutant", color: "#F59E0B" },
] as const;

function tierOf(points: number) {
  return TIERS.find((t) => points >= BADGE_THRESHOLDS[t.key]) ?? null;
}

const PODIUM = {
  1: { ring: "from-[#F6C453] to-[#E8590C]", box: "border-[#5A4716] bg-[#1C170B] text-[#F6C453]", h: "pt-20" },
  2: { ring: "from-[#C9CCD3] to-[#6E7380]", box: "border-[#3A3E47] bg-[#16181C] text-[#D5D7DD]", h: "pt-14" },
  3: { ring: "from-[#D08A4E] to-[#7A4A22]", box: "border-[#4A3320] bg-[#1A1410] text-[#D08A4E]", h: "pt-8" },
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
      className="flex flex-none items-center justify-center overflow-hidden rounded-full bg-[#22252B]"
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
        <User className="h-1/2 w-1/2 text-[#9AA0AA]" />
      )}
    </span>
  );
}

/** Palier du membre, remplacé par son titre s'il en a choisi un (même couleur). */
function TierTag({ e }: { e: LeaderboardEntry }) {
  const tier = tierOf(e.points);
  const title = titleOf(e.profileTitle, e.badges);
  if (!tier && !title) return null;
  return (
    <span
      className="text-[11px] font-bold uppercase tracking-widest"
      style={{ color: tier?.color ?? "#A3A8B3" }}
      title={title && tier ? `Palier ${tier.label}` : undefined}
    >
      {title ?? tier?.label}
    </span>
  );
}

function PodiumSpot({ e }: { e: LeaderboardEntry }) {
  const s = PODIUM[e.rank as 1 | 2 | 3];
  const size = e.rank === 1 ? 112 : 88;
  return (
    <Link
      href={profileHref(e.pseudo)}
      className={cn(
        "group flex min-w-0 flex-1 flex-col items-center gap-2",
        e.rank === 1 ? "order-2" : e.rank === 2 ? "order-1" : "order-3",
      )}
    >
      <span
        className={cn("rounded-full bg-gradient-to-br p-1", s.ring)}
        style={{ width: size + 8, height: size + 8 }}
      >
        <Avatar e={e} size={size} />
      </span>
      <span
        className={cn(
          anton.className,
          "max-w-full truncate text-[clamp(20px,3.5vw,34px)] leading-none text-[#ECECEE] group-hover:underline",
        )}
      >
        {e.pseudo}
      </span>
      <TierTag e={e} />
      <div
        className={cn(
          "mt-1 flex w-full flex-col items-center gap-1 rounded-t-xl border px-2 pb-4",
          s.box,
          s.h,
        )}
      >
        <span className="text-[13px] font-extrabold">#{e.rank}</span>
        <span className={cn(anton.className, "text-[clamp(26px,5vw,48px)] leading-none")}>
          {e.points}
        </span>
        <span className="text-[12px] text-[#9AA0AA]">points</span>
      </div>
    </Link>
  );
}

function Row({ e }: { e: LeaderboardEntry }) {
  // Vitrine choisie par le membre, sinon tous ses badges.
  const featured = featuredOf(e.featuredBadges, e.badges);
  const badges = featured.length
    ? featured.flatMap((k) => BADGES_CONFIG.filter((b) => b.key === k))
    : BADGES_CONFIG.filter((b) => e.badges.includes(b.key));
  // Fond choisi par le membre, sinon teinte automatique aux paliers Expert et Légende.
  const look = cardLook(e.cardStyle, e.badges, e.bannerColor);
  const frame = frameOf(e.avatarFrame, e.badges);
  return (
    <li>
      <Link
        href={profileHref(e.pseudo)}
        className="group relative flex items-center gap-3 overflow-hidden rounded-xl border border-[#23262D] bg-[#15171B] px-3 py-3 hover:border-[#3A3E47] sm:gap-4 sm:px-4"
        style={look ? { borderColor: look.border, background: look.background } : undefined}
      >
        {look?.shine && <span aria-hidden className="card-shine pointer-events-none absolute inset-0" />}
        <span
          className="w-8 flex-none text-center text-[15px] font-bold text-[#9AA0AA]"
          style={look ? { color: look.accent } : undefined}
        >
          {e.rank}
        </span>
        <FramedAvatar frame={frame} ring={3}>
          <Avatar e={e} size={frame ? 36 : 44} />
        </FramedAvatar>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 text-[16px] font-semibold text-[#ECECEE]">
            <span className="truncate">{e.pseudo}</span>
            {badges.map((b) => (
              <span key={b.key} title={`${b.label} – ${b.description}`} className="text-[14px]">
                {b.icon}
              </span>
            ))}
          </span>
          <TierTag e={e} />
          {e.versions.length > 0 && (
            <span className="mt-1 flex flex-wrap gap-1">
              {e.versions.slice(-3).map((v) => (
                <VersionPill key={v.id} version={v} kind="contributor" />
              ))}
            </span>
          )}
        </div>
        <div className="flex w-20 flex-none flex-col items-end">
          <span className={cn(anton.className, "text-[24px] leading-none text-[#ECECEE]")}>
            {e.points}
          </span>
          <span className="text-[12px] text-[#9AA0AA]">points</span>
        </div>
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

function RulesList() {
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[14px] text-[#C4C7CF]">
      {RULES.map(([title, text]) => (
        <li key={title}>
          <strong className="font-semibold text-[#ECECEE]">{title} :</strong>{" "}
          {text}
        </li>
      ))}
    </ul>
  );
}

/** Replié sur mobile, déplié dès md. */
function HowItWorks() {
  const box = "rounded-xl border border-[#23262D] bg-[#15171B] p-4";
  const title = "text-[13px] font-semibold uppercase tracking-wide text-[#A3A8B3]";
  return (
    <section aria-label="Comment ça marche ?">
      <details className={cn(box, "group md:hidden")}>
        <summary
          className={cn(
            title,
            "flex min-h-8 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden",
          )}
        >
          Comment ça marche ?
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="pt-3">
          <RulesList />
        </div>
      </details>
      <div className={cn(box, "hidden flex-col gap-3 md:flex")}>
        <h2 className={cn(title, "m-0")}>Comment ça marche ?</h2>
        <RulesList />
      </div>
    </section>
  );
}

/** Carte d'admin : mêmes cosmétiques que le classement, sans rang ni points. */
function AdminCard({ a }: { a: SiteAdmin }) {
  const featured = featuredOf(a.featuredBadges, a.badges);
  const badges = featured.length
    ? featured.flatMap((k) => BADGES_CONFIG.filter((b) => b.key === k))
    : BADGES_CONFIG.filter((b) => a.badges.includes(b.key));
  const look = cardLook(a.cardStyle, a.badges, a.bannerColor);
  const frame = frameOf(a.avatarFrame, a.badges);
  const title = titleOf(a.profileTitle, a.badges);
  return (
    <li>
      <Link
        href={profileHref(a.pseudo)}
        className="group relative flex items-center gap-3 overflow-hidden rounded-xl border border-[#23262D] bg-[#15171B] px-3 py-3 hover:border-[#3A3E47]"
        style={look ? { borderColor: look.border, background: look.background } : undefined}
      >
        {look?.shine && <span aria-hidden className="card-shine pointer-events-none absolute inset-0" />}
        <FramedAvatar frame={frame} ring={3}>
          <Avatar e={a} size={frame ? 36 : 44} />
        </FramedAvatar>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 text-[16px] font-semibold text-[#ECECEE]">
            <span className="truncate">{a.pseudo}</span>
            {badges.map((b) => (
              <span key={b.key} title={`${b.label} – ${b.description}`} className="text-[14px]">
                {b.icon}
              </span>
            ))}
          </span>
          <span
            className="text-[11px] font-bold uppercase tracking-widest"
            style={{ color: title ? titleColor(a.badges) : (look?.accent ?? "#8AB4FF") }}
          >
            {title ?? "Admin"}
          </span>
        </div>
      </Link>
    </li>
  );
}

/** Pied de page : les admins, qui ne participent pas au classement. */
function AdminsFooter({ admins }: { admins: SiteAdmin[] }) {
  return (
    <footer className="flex flex-col gap-3 border-t border-[#23262D] pt-6">
      <h2 className="m-0 text-[13px] font-semibold uppercase tracking-wide text-[#A3A8B3]">
        Les admins du site
      </h2>
      <p className="m-0 text-[14px] text-[#9AA0AA]">
        Ils gèrent le wiki et ne sont pas classés, pour que le classement reste
        équitable.
      </p>
      <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
        {admins.map((a) => (
          <AdminCard key={a.pseudo} a={a} />
        ))}
      </ul>
    </footer>
  );
}

export default async function ClassementPage() {
  const [entries, admins] = await Promise.all([
    getLeaderboard(),
    // Clerk indisponible : on omet simplement le pied de page.
    getSiteAdmins().catch(() => [] as SiteAdmin[]),
  ]);
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="min-h-full bg-[#0E0F12] text-[15px] leading-normal text-[#ECECEE]">
      <main className="mx-auto flex max-w-225 flex-col gap-8 px-4 py-10 sm:px-5">
        <header className="flex flex-col gap-2">
          <h1
            className={cn(
              anton.className,
              "m-0 text-[clamp(40px,6vw,64px)] uppercase leading-[0.95]",
            )}
          >
            Classement
          </h1>
          <p className="m-0 text-[#A3A8B3]">
            Les membres qui font vivre le wiki, depuis le début.
          </p>
        </header>

        <HowItWorks />

        {entries.length === 0 ? (
          <p className="rounded-[10px] border border-dashed border-[#3A3E47] px-5 py-10 text-center text-[#9AA0AA]">
            Personne n&apos;est encore classé. Propose un ajout sur une fiche
            pour ouvrir le bal !
          </p>
        ) : (
          <>
            <section aria-label="Podium" className="flex items-end gap-3 sm:gap-6">
              {podium.map((e) => (
                <PodiumSpot key={e.pseudo} e={e} />
              ))}
            </section>

            {rest.length > 0 && (
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {rest.map((e) => (
                  <Row key={e.pseudo} e={e} />
                ))}
              </ol>
            )}
          </>
        )}

        {admins.length > 0 && <AdminsFooter admins={admins} />}
      </main>
    </div>
  );
}
