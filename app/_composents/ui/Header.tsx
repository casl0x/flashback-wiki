"use client";

import { cn } from "@/lib/utils";
import {
  SignInButton,
  useClerk,
  useOrganizationList,
  useUser,
} from "@clerk/nextjs";
import { LogOut, Menu, Search, Settings, User, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import FeedbackButton from "@/app/_composents/feedback/FeedbackButton";
import NewsButton from "@/app/_composents/feedback/NewsButton";
import ProposeMenu from "@/app/_composents/proposal/ProposeMenu";
import NotificationBell from "./Notificationbell";

const LINKS: { href: string; label: string; also?: string[] }[] = [
  { href: "/explorer", label: "Explorer", also: ["/personnages"] },
  { href: "/joueurs", label: "Joueurs" },
  { href: "/musiques", label: "Musiques" },
  { href: "/createurs", label: "Créateurs" },
];

/** Pseudo du profil wiki, relu quand il change depuis la page profil. */
function useProfilePseudo(userId: string | undefined) {
  const [pseudo, setPseudo] = useState<string | null>(null);
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const load = () =>
      fetch("/api/me/pseudo")
        .then((r) => (r.ok ? r.json() : { pseudo: null }))
        .then((d: { pseudo: string | null }) => {
          if (!cancelled) setPseudo(d.pseudo);
        })
        .catch(() => {});
    load();
    window.addEventListener("pseudo-updated", load);
    return () => {
      cancelled = true;
      window.removeEventListener("pseudo-updated", load);
    };
  }, [userId]);
  return userId ? pseudo : null;
}

function UserMenu() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { userMemberships } = useOrganizationList({ userMemberships: true });
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isAdmin = userMemberships?.data?.some(
    (m) => m.organization.id === process.env.NEXT_PUBLIC_CLERK_ADMIN_ORG_ID,
  );
  const profilePseudo = useProfilePseudo(user?.id);
  // Pseudo du profil wiki en priorité, nom Clerk en repli.
  const name = profilePseudo ?? user?.username ?? user?.firstName ?? "Mon compte";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-sm text-text-primary hover:bg-elevated";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Mon compte"
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-transparent transition hover:ring-border-mid"
      >
        {user?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.imageUrl}
            alt=""
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-elevated text-xs font-bold">
            {name.slice(0, 2).toUpperCase()}
          </span>
        )}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-border bg-card p-1.5 shadow-2xl"
        >
          <p className="truncate px-3 pb-2 pt-1.5 text-xs text-text-muted">
            {name}
          </p>
          <Link
            href="/profil"
            role="menuitem"
            className={item}
            onClick={() => setOpen(false)}
          >
            <User className="h-4 w-4" aria-hidden /> Mon profil
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              role="menuitem"
              className={item}
              onClick={() => setOpen(false)}
            >
              <Settings className="h-4 w-4" aria-hidden /> Administration
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            className={cn(item, "text-red-400")}
            onClick={() => signOut({ redirectUrl: "/" })}
          >
            <LogOut className="h-4 w-4" aria-hidden /> Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

/** Recherche du menu : ouvre l'Univers avec le mot tapé. */
function HeaderSearch({ className, onDone }: { className?: string; onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/personnages?q=${encodeURIComponent(q.trim())}` : "/personnages");
        setQ("");
        onDone?.();
      }}
      className={cn("relative", className)}
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-soft" aria-hidden />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Rechercher un perso, un groupe ou un joueur"
        placeholder="Un perso, un groupe, un joueur…"
        className="h-11 w-full rounded-md bg-raise pl-11 pr-3 text-[15px] text-foreground placeholder:text-soft focus:outline-3 focus:outline-white"
      />
    </form>
  );
}

export default function Header() {
  const pathname = usePathname();
  const { isLoaded, isSignedIn } = useUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const isActive = (l: { href: string; also?: string[] }) =>
    [l.href, ...(l.also ?? [])].some(
      (h) => pathname === h || pathname.startsWith(`${h}/`),
    );

  const linkCls = (l: { href: string; also?: string[] }) =>
    cn(
      "inline-flex min-h-11 items-center rounded-md px-3.5 text-[15px] font-semibold no-underline transition-colors",
      isActive(l) ? "bg-lilac text-ink" : "text-foreground hover:bg-raise",
    );

  // L'admin a son propre menu (avec « Retour au site ») : pas de header du site.
  if (pathname.startsWith("/admin")) return null;

  return (
    <header className="sticky top-0 z-50 w-full bg-ink">
      <div className="wrap-v3 flex min-h-17 items-center gap-1.5 py-3 sm:gap-2 lg:gap-4">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={menuOpen}
          className="-ml-2 flex h-11 w-11 flex-none items-center justify-center rounded-md text-foreground hover:bg-raise lg:hidden"
        >
          {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
        <Link href="/" className="flex flex-none items-center">
          <Image
            src="/brand/logo-navbar.svg"
            alt="Flashback Wiki, accueil"
            width={148}
            height={36}
            priority
            className="h-6.5 w-auto sm:h-9"
          />
        </Link>

        <nav aria-label="Navigation principale" className="hidden flex-none gap-0.5 lg:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={linkCls(l)} aria-current={isActive(l) ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>

        <HeaderSearch className="hidden min-w-0 flex-1 lg:block" />

        <div className="ml-auto flex flex-none items-center gap-1 lg:ml-0">
          <span className="hidden items-center sm:flex">
            <NewsButton />
            <FeedbackButton />
          </span>
          <ProposeMenu
            label="Contribuer"
            className="flex min-h-11 items-center gap-2 rounded-md bg-violet px-2.5 text-[14px] font-bold text-white hover:bg-[#6D28D9] sm:px-4 sm:text-[15px] max-sm:[&_svg]:hidden"
          />
          {isLoaded && isSignedIn && (
            <>
              <NotificationBell />
              <UserMenu />
            </>
          )}
          {isLoaded && !isSignedIn && (
            <SignInButton mode="modal">
              <button
                type="button"
                className="min-h-11 cursor-pointer rounded-md bg-raise px-3.5 text-[15px] font-semibold text-foreground hover:bg-line"
              >
                <span className="sm:hidden">Connexion</span>
                <span className="hidden sm:inline">Se connecter</span>
              </button>
            </SignInButton>
          )}
        </div>
      </div>

      {menuOpen && (
        <div className="wrap-v3 flex max-h-[calc(100dvh-4.25rem)] flex-col gap-3 overflow-y-auto border-t border-line pb-5 pt-4 lg:hidden">
          <HeaderSearch onDone={() => setMenuOpen(false)} />
          <nav aria-label="Navigation principale" className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                aria-current={isActive(l) ? "page" : undefined}
                className={cn(
                  "display flex min-h-14 items-center rounded-md px-3 text-[32px] no-underline",
                  isActive(l) ? "bg-lilac text-ink" : "text-foreground hover:bg-raise",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex flex-wrap gap-1 sm:hidden">
            <NewsButton />
            <FeedbackButton />
          </div>
        </div>
      )}
    </header>
  );
}
