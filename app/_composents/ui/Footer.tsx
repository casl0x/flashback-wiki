import { EDITOR_LINKTREE, LEGAL_EDITOR, LEGAL_LINKS, SUPPORT_URL } from "@/lib/legal";
import { SITE_NAME } from "@/lib/site";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-line bg-ink">
      <div className="wrap-v3 flex flex-col gap-4 py-7 text-[14px] text-soft sm:flex-row sm:items-center sm:justify-between ">
        <p>
          {SITE_NAME} · wiki communautaire non officiel, sans lien avec l&apos;équipe
          de Flashback WL · par{" "}
          <a
            href={EDITOR_LINKTREE}
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-secondary underline underline-offset-2 transition-colors hover:text-text-primary"
          >
            {LEGAL_EDITOR}
          </a>
        </p>
        <nav aria-label="Informations légales">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {SUPPORT_URL && (
              <li>
                <Link
                  href="/soutenir"
                  className="inline-flex min-h-8 items-center text-foreground underline underline-offset-4 hover:text-lilac"
                >
                  Soutenir le wiki
                </Link>
              </li>
            )}
            {LEGAL_LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="inline-flex min-h-8 items-center text-foreground underline underline-offset-4 hover:text-lilac"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
