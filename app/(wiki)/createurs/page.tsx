"use client";

import { useSearch } from "@/app/_composents/SearchContext";
import { PublishCreatorPostButton } from "@/app/_composents/user/PublishCreatorPostButton";
import { ReportButton } from "@/app/_composents/user/ReportButton";
import { deleteCreatorPost, toggleCreatorPostLike } from "@/app/profil/actions";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { anton } from "@/lib/fonts";
import { tiktokVideoId, videoEmbed, youtubeThumbnail } from "@/lib/media-embed";
import { cn, matchesSearch, profileHref } from "@/lib/utils";
import { useUser } from "@clerk/nextjs";
import { Film, Heart, Play, Trash2, User, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type CreatorPost = {
  id: string;
  type: "ARTISTE" | "EDITEUR" | "BESTOF";
  imageUrl: string | null;
  linkUrl: string | null;
  platform: string | null;
  caption: string | null;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  characters: { id: string; nom: string }[];
  creator: {
    pseudo: string;
    avatarUrl: string | null;
    profilePseudo: string | null;
    clerkUserId: string;
  };
};

const PLATFORM_LABELS: Record<string, string> = {
  TWITTER: "Twitter / X",
  TIKTOK: "TikTok",
  YOUTUBE: "YouTube",
  INSTAGRAM: "Instagram",
  TWITCH: "Twitch",
  AUTRE: "Autre",
};

const TYPE_STYLE = {
  ARTISTE: { label: "Fan art", color: "#E5A3F0" },
  EDITEUR: { label: "Edit", color: "#8AB4FF" },
  BESTOF: { label: "Best-of", color: "#FF6B6B" },
} as const;

// Les best-of ne sont plus proposés sur cette page : seuls les fan arts
// et les edits y sont affichés et publiés.
const SHOWN_TYPES = ["ARTISTE", "EDITEUR"] as const;

const TABS = [
  { key: "TOUS" as const, label: "Tous" },
  { key: "ARTISTE" as const, label: "Fan arts" },
  { key: "EDITEUR" as const, label: "Edits" },
];

type Tab = (typeof TABS)[number]["key"];

export default function CreateursPage() {
  const ctx = useSearch();
  const query = ctx?.query ?? "";
  const { user, isSignedIn } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState<CreatorPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("TOUS");
  const [viewer, setViewer] = useState<CreatorPost | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const closeViewer = useCallback(() => {
    setViewer(null);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!viewer) return;
    dialogRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeViewer();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewer, closeViewer]);

  const load = useCallback(() => {
    fetch("/api/creator-posts")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = data.filter((p) =>
    (SHOWN_TYPES as readonly string[]).includes(p.type),
  );

  const filtered = shown.filter((p) => {
    const matchTab = tab === "TOUS" || p.type === tab;
    const matchSearch =
      matchesSearch(p.creator.pseudo, query) ||
      matchesSearch(p.caption, query) ||
      p.characters.some((c) => matchesSearch(c.nom, query));

    return matchTab && matchSearch;
  });

  async function handleDelete(id: string) {
    setData((prev) => prev.filter((p) => p.id !== id));
    await deleteCreatorPost(id);
  }

  function handleToggleLike(postId: string) {
    if (!isSignedIn) {
      router.push(`/sign-in?redirect_url=${pathname}`);
      return;
    }
    const apply = (p: CreatorPost) =>
      p.id === postId
        ? {
            ...p,
            likedByMe: !p.likedByMe,
            likeCount: p.likeCount + (p.likedByMe ? -1 : 1),
          }
        : p;

    setData((prev) => prev.map(apply));
    setViewer((prev) => (prev ? apply(prev) : prev));

    toggleCreatorPostLike(postId).catch(() => {
      setData((prev) => prev.map(apply));
      setViewer((prev) => (prev ? apply(prev) : prev));
    });
  }

  const viewerEmbed =
    viewer && viewer.type !== "ARTISTE" ? videoEmbed(viewer.linkUrl) : null;

  function openViewer(post: CreatorPost, trigger: HTMLElement) {
    triggerRef.current = trigger;
    setViewer(post);
  }

  return (
    <div className="min-h-full bg-[#0E0F12] text-[15px] leading-normal text-[#ECECEE]">
      <header className="mx-auto max-w-295 px-4 pt-10 pb-4 sm:px-5 sm:pt-14">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1
              className={cn(
                anton.className,
                "m-0 text-[clamp(48px,9vw,80px)] uppercase leading-[0.95]",
              )}
            >
              Créations
            </h1>
            <p className="mt-3 max-w-2xl text-[16px] text-[#A3A8B3]">
              Fan arts, edits et créations de la communauté autour des
              personnages de Flashback.
            </p>
          </div>
          <div className="flex flex-none items-center gap-4">
            <PublishCreatorPostButton
              allowedTypes={[...SHOWN_TYPES]}
              onPublished={load}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-[#2F6FEB] px-4 text-[14px] font-bold text-white hover:bg-[#2F6FEB]/90 transition-colors"
            />
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-295 flex-col gap-6 px-4 pb-16 sm:px-5">
        <div
          role="tablist"
          aria-label="Filtrer les créations"
          className="flex flex-wrap gap-2"
        >
          {TABS.map((t) => {
            const count =
              t.key === "TOUS"
                ? shown.length
                : shown.filter((p) => p.type === t.key).length;
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.key)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 text-[14px] font-semibold transition-colors",
                  on
                    ? "border-[#ECECEE] bg-[#ECECEE] text-[#0E0F12]"
                    : "border-[#3A3E47] text-[#C4C7CF] hover:border-[#6E7380]",
                )}
              >
                {t.key !== "TOUS" && (
                  <span
                    aria-hidden
                    className="h-2 w-2 flex-none rounded-full"
                    style={{ background: TYPE_STYLE[t.key].color }}
                  />
                )}
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[11px] font-bold",
                    on ? "bg-[#0E0F12]/10" : "bg-[#23262D]",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="columns-2 gap-3 sm:columns-2 lg:columns-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <div
                key={i}
                className="mb-3 aspect-square animate-pulse rounded-xl border border-[#23262D] bg-[#15171B]"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#3A3E47] py-16 text-center text-[#9AA0AA]">
            <p className="text-[14px]">
              {query
                ? `Aucune création ne correspond à "${query}".`
                : "Aucune création dans cette catégorie pour l'instant."}
            </p>
          </div>
        ) : (
          <div className="columns-2 gap-3 sm:columns-2 lg:columns-3">
            {filtered.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                isOwn={!!user && post.creator.clerkUserId === user.id}
                onDelete={handleDelete}
                onOpen={openViewer}
                onToggleLike={handleToggleLike}
              />
            ))}
          </div>
        )}
      </main>

      {viewer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={closeViewer}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={viewer.caption ?? "Création"}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-full max-w-2xl flex-col gap-3 outline-none"
          >
            <button
              onClick={closeViewer}
              aria-label="Fermer la visionneuse"
              className="absolute -top-11 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>

            {viewer.type === "ARTISTE" && viewer.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cloudinaryUrl(viewer.imageUrl, "w_1200")}
                alt={viewer.caption ?? `Création de ${viewer.creator.pseudo}`}
                className="max-h-[75vh] w-auto rounded-lg object-contain"
              />
            ) : viewerEmbed ? (
              <iframe
                key={viewerEmbed.src}
                src={viewerEmbed.src}
                title={viewer.caption ?? `Création de ${viewer.creator.pseudo}`}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                className={cn(
                  "rounded-lg border-0 bg-black",
                  viewerEmbed.vertical
                    ? "mx-auto aspect-[9/16] h-[75vh] max-h-[75vh] w-auto max-w-full"
                    : "aspect-video w-[min(42rem,calc(100vw-2rem))]",
                )}
              />
            ) : (
              <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg bg-[#15171B]">
                {postThumbnail(viewer) ? (
                  <Image
                    src={postThumbnail(viewer)!}
                    alt=""
                    fill
                    unoptimized
                    sizes="800px"
                    className="object-cover"
                  />
                ) : null}
                <a
                  href={viewer.linkUrl ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-[#0E0F12] hover:bg-white"
                  aria-label={`Ouvrir sur ${viewer.platform ? PLATFORM_LABELS[viewer.platform] : "le site"}`}
                >
                  <Play className="ml-1 h-6 w-6 fill-current" />
                </a>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#15171B] px-4 py-3">
              <div className="flex min-w-0 flex-col gap-1">
                {viewer.caption && (
                  <p className="text-[14px] text-[#ECECEE]">{viewer.caption}</p>
                )}
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#9AA0AA]">
                  <AuthorName
                    pseudo={viewer.creator.pseudo}
                    profilePseudo={viewer.creator.profilePseudo}
                    className="font-semibold text-[#C4C7CF]"
                  />
                  {viewer.characters.length > 0 && (
                    <span>
                      avec{" "}
                      {viewer.characters.map((c, i) => (
                        <span key={c.id}>
                          {i > 0 && ", "}
                          <Link
                            href={`/personnages/${c.id}`}
                            className="text-[#8AB4FF] hover:underline"
                          >
                            {c.nom}
                          </Link>
                        </span>
                      ))}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-none items-center gap-4">
                <LikeButton
                  liked={viewer.likedByMe}
                  count={viewer.likeCount}
                  onToggle={() => handleToggleLike(viewer.id)}
                />
                {viewer.linkUrl && (
                  <a
                    href={viewer.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center gap-1 text-[13px] font-semibold text-[#8AB4FF] hover:underline"
                  >
                    Ouvrir ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PostCard({
  post,
  isOwn,
  onDelete,
  onOpen,
  onToggleLike,
}: {
  post: CreatorPost;
  isOwn: boolean;
  onDelete: (id: string) => void;
  onOpen: (post: CreatorPost, trigger: HTMLElement) => void;
  onToggleLike: (postId: string) => void;
}) {
  const style = TYPE_STYLE[post.type];
  const thumb = post.type !== "ARTISTE" ? postThumbnail(post) : null;
  const tiktok = post.type !== "ARTISTE" && !!tiktokVideoId(post.linkUrl);
  const alt = post.caption ?? `Création de ${post.creator.pseudo}`;

  return (
    <div className="group relative mb-3 break-inside-avoid overflow-hidden rounded-xl border border-[#23262D] bg-[#15171B] transition-colors hover:border-[#3A3E47]">
      {isOwn ? (
        <button
          onClick={() => onDelete(post.id)}
          aria-label="Supprimer cette création"
          className="absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ) : (
        <ReportButton
          targetType="POST"
          targetId={post.id}
          label=""
          ariaLabel="Signaler cette création"
          className="absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
        />
      )}

      <button
        type="button"
        onClick={(e) => onOpen(post, e.currentTarget)}
        aria-label={`Agrandir : ${alt}`}
        className="relative block w-full cursor-zoom-in"
      >
        <span
          className="absolute left-2 top-2 z-10 rounded px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[#0E0F12]"
          style={{ background: style.color }}
        >
          {style.label}
        </span>

        {post.type === "ARTISTE" && post.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cloudinaryUrl(post.imageUrl, "w_500,c_fill")}
            alt={alt}
            className="w-full object-cover transition-transform group-hover:scale-[1.02]"
          />
        ) : (
          <span
            className={cn(
              "relative block w-full bg-[#22252B]",
              tiktok ? "aspect-[3/4]" : "aspect-video",
            )}
          >
            {thumb ? (
              <Image
                src={thumb}
                alt={alt}
                fill
                unoptimized
                sizes="400px"
                className="object-cover"
              />
            ) : tiktok ? (
              <TiktokCover url={post.linkUrl} />
            ) : (
              <span className="flex h-full w-full items-center justify-center">
                <Film className="h-6 w-6 text-[#8AB4FF]" />
              </span>
            )}
            {!(tiktok && !thumb) && (
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/85 text-[#0E0F12]">
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                </span>
              </span>
            )}
          </span>
        )}
      </button>

      <div className="flex flex-col gap-1.5 p-3">
        {post.caption && (
          <p className="m-0 line-clamp-2 text-[13px] text-[#D5D7DD]">
            {post.caption}
          </p>
        )}
        {post.characters.length > 0 && (
          <div className="flex flex-wrap items-baseline gap-1 text-[12px] text-[#9AA0AA]">
            avec
            {post.characters.map((c) => (
              <Link
                key={c.id}
                href={`/personnages/${c.id}`}
                className="text-[#8AB4FF] hover:underline"
              >
                {c.nom}
              </Link>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#23262D] bg-[#22252B]">
              {post.creator.avatarUrl ? (
                <Image
                  src={post.creator.avatarUrl}
                  width={20}
                  height={20}
                  alt=""
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-3 w-3 text-[#9AA0AA]" />
              )}
            </span>
            <AuthorName
              pseudo={post.creator.pseudo}
              profilePseudo={post.creator.profilePseudo}
              className="truncate text-[12px] font-semibold text-[#C4C7CF]"
            />
          </div>
          <LikeButton
            liked={post.likedByMe}
            count={post.likeCount}
            onToggle={() => onToggleLike(post.id)}
            className="flex-none"
          />
        </div>
      </div>
    </div>
  );
}

/** Miniature d'une vidéo (YouTube uniquement : TikTok n'en fournit pas). */
function postThumbnail(post: CreatorPost): string | null {
  return youtubeThumbnail(post.linkUrl);
}

/**
 * Couverture d'un edit TikTok : TikTok ne fournit plus de miniature
 * (son oEmbed ne renvoie qu'un lecteur), on affiche donc une carte
 * aux couleurs de la plateforme avec le compte de l'auteur.
 */
function TiktokCover({ url }: { url: string | null }) {
  const handle = url?.match(/tiktok\.com\/(@[\w.-]+)/)?.[1];
  return (
    <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden bg-[#0B0B0F]">
      <span
        aria-hidden
        className="absolute -left-1/4 -top-1/4 h-3/4 w-3/4 rounded-full bg-[#25F4EE]/25 blur-3xl"
      />
      <span
        aria-hidden
        className="absolute -bottom-1/4 -right-1/4 h-3/4 w-3/4 rounded-full bg-[#FE2C55]/25 blur-3xl"
      />
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="relative h-12 w-12 text-white [filter:drop-shadow(-2px_-2px_0_#25F4EE)_drop-shadow(2px_2px_0_#FE2C55)]"
        fill="currentColor"
      >
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.75a4.85 4.85 0 0 1-1.01-.06z" />
      </svg>
      {handle && (
        <span className="relative max-w-[85%] truncate text-[13px] font-semibold text-white/80">
          {handle}
        </span>
      )}
    </span>
  );
}

function LikeButton({
  liked,
  count,
  onToggle,
  className,
}: {
  liked: boolean;
  count: number;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-pressed={liked}
      aria-label={liked ? "Retirer le like" : "Liker cette création"}
      className={cn(
        "flex items-center gap-1 text-[12px] font-semibold transition-colors",
        liked ? "text-[#FF6B81]" : "text-[#9AA0AA] hover:text-[#ECECEE]",
        className,
      )}
    >
      <Heart className={cn("h-3.5 w-3.5", liked && "fill-current")} />
      {count > 0 && count}
    </button>
  );
}

/** Pseudo cliquable vers le profil public, sauf si le membre l'a masqué. */
function AuthorName({
  pseudo,
  profilePseudo,
  className,
}: {
  pseudo: string;
  profilePseudo: string | null;
  className?: string;
}) {
  if (!profilePseudo) {
    return <span className={className}>{pseudo}</span>;
  }
  return (
    <Link
      href={profileHref(profilePseudo)}
      className={cn(className, "hover:underline")}
    >
      {pseudo}
    </Link>
  );
}
