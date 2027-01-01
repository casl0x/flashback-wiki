import { ButtonLink, Notice, PageHeader } from "@/app/_composents/admin/ui";
import { pick } from "@/app/_composents/v3/ui";
import { JOURNAL_SECTIONS, isJournalSection, type JournalDetail } from "@/lib/admin/journal-kinds";
import { prisma, readOptional } from "@/lib/db";
import { cn } from "@/lib/utils";
import type { Prisma } from "@prisma/client";
import { Search } from "lucide-react";
import Link from "next/link";
import ChangeList, { type Change } from "./ChangeList";

export const dynamic = "force-dynamic";

const STEP = 50;

type Props = { searchParams: Promise<{ q?: string; par?: string; dans?: string; n?: string }> };

export default async function ModificationsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 100) ?? "";
  const section = isJournalSection(sp.dans) ? sp.dans : undefined;
  const limit = Math.min(1000, Math.max(STEP, Number(sp.n) || STEP));

  const where: Prisma.AdminChangeWhereInput = {
    ...(sp.par ? { adminUserId: sp.par } : {}),
    ...(section ? { section } : {}),
    ...(q
      ? {
          OR: (["label", "action", "adminName"] as const).map((k) => ({ [k]: { contains: q, mode: "insensitive" as const } })),
        }
      : {}),
  };
  const data = await readOptional(() => Promise.all([
    prisma.adminChange.findMany({ where, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.adminChange.count({ where }),
    // Une personne par compte, sous son nom le plus récent.
    prisma.adminChange.findMany({
      distinct: ["adminUserId"],
      orderBy: [{ adminUserId: "asc" }, { createdAt: "desc" }],
      select: { adminUserId: true, adminName: true },
    }),
  ]), null);

  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: q || undefined, par: sp.par, dans: section, ...patch })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/modifications?${s}` : "/admin/modifications";
  };
  const chip = (on: boolean) => cn(pick(false), "bg-raise hover:bg-line", on && "bg-lilac text-ink hover:bg-lilac");

  const header = (
    <PageHeader title="Modifications" meta="Qui a changé quoi, dans tout ce que les éditeurs peuvent modifier." />
  );
  if (!data) {
    return (
      <>
        {header}
        <Notice tone="error">
          La base de données n&apos;a pas encore la table du journal. Elle arrive avec la mise en ligne de cette version.
        </Notice>
      </>
    );
  }
  const [rows, total, people] = data;
  const changes: Change[] = rows.map((r) => ({
    id: r.id,
    par: r.adminName,
    action: r.action,
    label: r.label,
    href: r.href,
    details: (Array.isArray(r.details) ? r.details : []) as JournalDetail[],
    at: r.createdAt.toISOString(),
  }));
  const filtered = !!(q || sp.par || section);

  return (
    <>
      {header}
      <section aria-label="Filtres" className="flex flex-col gap-3 rounded-md bg-panel p-4 sm:p-5">
        <form action="/admin/modifications" className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5E4E77]" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            key={q}
            aria-label="Chercher une modification"
            placeholder="Un perso, un groupe, une personne"
            className="h-13 w-full rounded-md bg-foreground pl-12 pr-4 text-[17px] text-ink placeholder:text-[#5E4E77]"
          />
          {sp.par && <input type="hidden" name="par" value={sp.par} />}
          {section && <input type="hidden" name="dans" value={section} />}
        </form>
        {people.length > 1 && (
          <Row title="Fait par">
            <Link href={link({ par: undefined })} className={chip(!sp.par)}>
              Tout le monde
            </Link>
            {people
              .sort((a, b) => a.adminName.localeCompare(b.adminName, "fr"))
              .map((p) => (
                <Link key={p.adminUserId} href={link({ par: p.adminUserId })} className={chip(sp.par === p.adminUserId)}>
                  {p.adminName}
                </Link>
              ))}
          </Row>
        )}
        <Row title="Dans">
          <Link href={link({ dans: undefined })} className={chip(!section)}>
            Tout
          </Link>
          {JOURNAL_SECTIONS.map((s) => (
            <Link key={s.key} href={link({ dans: s.key })} className={chip(section === s.key)}>
              {s.label}
            </Link>
          ))}
        </Row>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[16px] text-soft">
        <span>
          {total} modification{total > 1 ? "s" : ""}
        </span>
        {filtered && (
          <Link href="/admin/modifications" className="text-lilac underline-offset-4 hover:underline focus-visible:underline">
            Tout réafficher
          </Link>
        )}
      </div>
      {changes.length ? (
        <ChangeList changes={changes} />
      ) : (
        <p className="m-0 rounded-md bg-panel p-10 text-center text-[16px] text-soft">
          {filtered
            ? "Aucune modification ne correspond."
            : "Rien pour l'instant. Les modifications s'ajoutent ici dès qu'un admin ou un éditeur enregistre quelque chose."}
        </p>
      )}
      {total > changes.length && (
        <ButtonLink href={link({ n: String(limit + STEP) })} scroll={false} className="self-start">
          Voir les plus anciennes
        </ButtonLink>
      )}
    </>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="w-22 flex-none text-[15px] text-soft">{title}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
