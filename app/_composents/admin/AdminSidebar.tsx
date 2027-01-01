"use client";

import { isNavActive, navFor } from "@/lib/admin/nav";
import type { AdminLevel } from "@/lib/admin/permissions";
import { cn } from "@/lib/utils";
import { Menu, Search, X } from "lucide-react";
import { OPEN_ADMIN_SEARCH } from "./AdminCommandPalette";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export default function AdminSidebar({
  pending,
  admin,
}: {
  pending: number;
  admin: { name: string; imageUrl: string | null; level: AdminLevel | null } | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Les éditeurs ne voient que les sections qui leur sont ouvertes.
  const sections = navFor(admin?.level ?? null);
  const badgeFor = (href: string) => (href === "/admin/moderation" ? pending : 0);

  const nav = (
    <nav aria-label="Administration" className="flex flex-col gap-0.5">
      {sections.map((s, si) => (
        <div key={si} className="flex flex-col gap-0.5">
          {s.title && (
            <span className="px-3 pb-1 pt-4 text-[14px] font-semibold text-[#CDB4FF]">
              {s.title}
            </span>
          )}
          {s.items.map((i) => {
            const on = isNavActive(i, pathname);
            const badge = badgeFor(i.href);
            return (
              <Link
                key={i.href}
                href={i.href}
                onClick={() => setOpen(false)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-[16px] font-semibold",
                  on ? "bg-white text-ink" : "text-white hover:bg-[#4C22A0]",
                )}
              >
                <span>{i.label}</span>
                {!!badge && (
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-sm bg-[#F5B83D] px-1.5 text-[14px] font-bold text-ink">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Barre mobile */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between bg-[#3A1880] px-3 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2.5 text-[16px] font-bold text-white">
              <Logo />
              Admin
            </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ouvrir le menu"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-white"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={cn(
          "fixed left-0 top-0 z-50 flex h-dvh w-[250px] flex-col gap-5 overflow-y-auto bg-[#3A1880] px-3.5 py-5 transition-transform lg:sticky lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-2">
          <Link href="/admin" className="flex items-center gap-2.5 text-[16px] font-bold text-white">
              <Logo />
              Admin
            </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fermer le menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            window.dispatchEvent(new Event(OPEN_ADMIN_SEARCH));
          }}
          className="flex min-h-12 items-center gap-2.5 rounded-md bg-[#5B2BB5] px-3.5 text-left text-[15px] font-semibold text-white hover:bg-[#6A37C7]"
        >
          <Search className="h-4.5 w-4.5" aria-hidden />
          <span className="flex-1">Aller à…</span>
          <kbd className="font-serif text-[15px]">⌘K</kbd>
        </button>
        {nav}
        <div className="mt-auto flex flex-col gap-2.5 px-2">
          {admin && (
            <span className="flex items-center gap-3 pt-4">
              {admin.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={admin.imageUrl} alt="" className="h-11 w-11 rounded-full object-cover" />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F5B83D] font-bold text-ink">
                  {admin.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[16px] font-semibold text-white">
                  {admin.name}
                  {admin.level === "editor" && <span className="font-normal">, éditeur</span>}
                </span>
                <Link href="/" className="text-[15px] text-[#DCCBFF] underline-offset-4 hover:underline focus-visible:underline hover:text-white">
                  Retour au site
                </Link>
              </span>
            </span>
          )}
        </div>
      </aside>
    </>
  );
}

/** Logo du site, comme dans l'en-tête public. */
function Logo() {
  return (
    <Image src="/brand/logo-navbar.svg" alt="Flashback Wiki" width={148} height={36} className="h-7 w-auto" />
  );
}
