"use client";

import { pick } from "@/app/_composents/v3/ui";
import { LEGAL_LINKS } from "@/lib/legal";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function LegalNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Pages légales" className="flex flex-wrap gap-2 lg:sticky lg:top-24 lg:w-60 lg:flex-none lg:flex-col">
      {LEGAL_LINKS.map((l) => {
        const on = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={cn(pick(false), "lg:min-h-12 lg:justify-start", on && "bg-lilac text-ink hover:bg-lilac")}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
