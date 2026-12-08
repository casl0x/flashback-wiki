"use client";

import { CREATE_ACTIONS, navItemFor } from "@/lib/admin/nav";
import { canAccess, type AdminLevel } from "@/lib/admin/permissions";
import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Barre du haut de l'admin : fil d'Ariane et bouton « + Créer ». */
export default function AdminTopbar({ level }: { level: AdminLevel | null }) {
  const pathname = usePathname();
  const found = navItemFor(pathname);
  const deeper = found && !found.item.exact && pathname !== found.item.href;
  const creates = CREATE_ACTIONS.filter((a) => canAccess(level, a.section));

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="flex min-h-14 flex-wrap items-center gap-3 border-b border-[#23262D] bg-[#0F1115] px-4 py-2 sm:px-8">
      <nav aria-label="Fil d’Ariane" className="min-w-0 flex-1 truncate text-[13px] text-[#9AA0AA]">
        <Link href="/admin" className="hover:text-[#ECECEE]">
          Admin
        </Link>
        {found?.group && <span> / {found.group}</span>}
        {found && !found.item.exact && (
          <>
            {" / "}
            {deeper ? (
              <Link href={found.item.href} className="hover:text-[#ECECEE]">
                {found.item.label}
              </Link>
            ) : (
              <strong className="font-semibold text-[#ECECEE]">{found.item.label}</strong>
            )}
          </>
        )}
        {found?.item.exact && (
          <>
            {" / "}
            <strong className="font-semibold text-[#ECECEE]">{found.item.label}</strong>
          </>
        )}
      </nav>
      {creates.length > 0 && (
        <div ref={ref} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#2F6FEB] px-3.5 text-[14px] font-semibold text-white hover:bg-[#2A63D4]"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Créer
            <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </button>
          {open && (
            <div
              role="menu"
              className="absolute right-0 top-full z-40 mt-1.5 flex min-w-48 flex-col rounded-lg border border-[#2B2E35] bg-[#15171B] p-1 shadow-xl"
            >
              {creates.map((c) => (
                <Link
                  key={c.href}
                  role="menuitem"
                  href={c.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-10 items-center rounded-md px-3 text-[14px] text-[#C4C7CF] hover:bg-[#1F2A44] hover:text-white"
                >
                  {c.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
