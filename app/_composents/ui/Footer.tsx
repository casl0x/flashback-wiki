import { EDITOR_LINKTREE, LEGAL_EDITOR, LEGAL_LINKS, SUPPORT_URL } from "@/lib/legal";
import { SITE_NAME } from "@/lib/site";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between lg:px-5">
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
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {SUPPORT_URL && (
              <li>
                <Link
                  href="/soutenir"
                  className="text-text-secondary transition-colors hover:text-text-primary"
                >
                  Soutenir le wiki
                </Link>
              </li>
            )}
            {LEGAL_LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="transition-colors hover:text-text-primary"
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
