import { ButtonLink, PageHeader } from "@/app/_composents/admin/ui";
import {
  characterListInclude,
  characterWhere,
  currentJob,
  MISSING_FILTERS,
  parseMissing,
} from "@/lib/admin/character-list";
import { prisma } from "@/lib/db";
import AdminCharacterFilters from "../../_composents/admin/AdminCharacterFilters";
import Link from "next/link";
import CharactersTable from "./CharactersTable";

const chipClass = (active: boolean) =>
  active
    ? "rounded-full border border-[#2A4C8F] bg-[#13203A] px-3 py-1 text-[13px] font-semibold text-[#B9D2FF]"
    : "rounded-full border border-[#2B2E35] px-3 py-1 text-[13px] font-semibold text-[#C4C7CF] hover:text-[#ECECEE]";

export const dynamic = "force-dynamic";
const PER_PAGE = 25;

type Props = {
  searchParams: Promise<{
    q?: string;
    version?: string;
    etat?: string;
    groupe?: string;
    role?: string;
    incomplet?: string;
    manque?: string;
    streamer?: string;
    sort?: string;
    page?: string;
  }>;
};

export default async function AdminCharacters({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = characterWhere(sp);

  const [total, rows, versionRows, players] = await Promise.all([
    prisma.character.count({ where }),
    prisma.character.findMany({
      where,
      include: characterListInclude,
      orderBy: { nom: sp.sort === "z→a" ? "desc" : "asc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    prisma.version.findMany({
      orderBy: [{ ordre: "asc" }, { id: "asc" }],
      select: { id: true, label: true, color: true, ordre: true, enCours: true },
    }),
    prisma.player.findMany({ orderBy: { pseudo: "asc" }, select: { id: true, pseudo: true } }),
  ]);
  const versions = versionRows.map((v) => ({ id: v.id, label: v.label, color: v.color, ordre: String(v.ordre) }));
  const currentVersion = versionRows.find((v) => v.enCours) ?? null;

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const qs = (p: number) => {
    const params = new URLSearchParams();
    for (const k of ["q", "version", "etat", "groupe", "role", "incomplet", "manque", "streamer", "sort"] as const)
      if (sp[k]) params.set(k, sp[k]!);
    params.set("page", String(p));
    return `?${params}`;
  };
  const exportParams = new URLSearchParams();
  for (const k of ["q", "version", "etat", "groupe", "role", "incomplet", "manque", "streamer", "sort"] as const)
    if (sp[k]) exportParams.set(k, sp[k]!);

  const missing = parseMissing(sp.manque);
  // Activer un filtre « il manque » sans version choisie restreint aussi à la version en cours
  // (on peut ensuite retirer la pastille « Version actuelle » pour voir toutes les versions).
  const withCurrentVersion = (changes: Record<string, string | null>, activating: boolean) =>
    activating && !sp.version && currentVersion ? { ...changes, version: currentVersion.id } : changes;
  const toggleHref = (changes: Record<string, string | null>) => {
    const p = new URLSearchParams(exportParams);
    for (const [k, v] of Object.entries(changes)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    const str = p.toString();
    return str ? `/admin/characters?${str}` : "/admin/characters";
  };

  return (
    <>
      <PageHeader
        title="Personnages"
        meta={`${total} fiche${total > 1 ? "s" : ""}`}
        actions={
          <>
            <ButtonLink
              href={`/admin/characters/export?${exportParams}`}
              prefetch={false}
            >
              Exporter CSV
            </ButtonLink>
            <ButtonLink
              href={`/admin/characters/new?back=${encodeURIComponent(
                exportParams.toString()
                  ? `/admin/characters?${exportParams}`
                  : "/admin/characters",
              )}`}
              variant="primary"
            >
              + Nouveau personnage
            </ButtonLink>
          </>
        }
      />

      <AdminCharacterFilters versions={versions} resultCount={rows.length} />

      <div className="flex flex-wrap items-center gap-2" aria-label="Fiches incomplètes">
        <span className="text-[12px] font-semibold text-[#9AA0AA]">Il manque :</span>
        <Link
          href={toggleHref(
            withCurrentVersion({ incomplet: sp.incomplet === "1" ? null : "1" }, sp.incomplet !== "1"),
          )}
          aria-pressed={sp.incomplet === "1"}
          title="Sans image, sans joueur ou sans organisation"
          className={chipClass(sp.incomplet === "1")}
        >
          {sp.incomplet === "1" ? "Au moins un élément ✕" : "Au moins un élément"}
        </Link>
        {MISSING_FILTERS.map((m) => {
          const active = missing.includes(m.key);
          const next = active ? missing.filter((k) => k !== m.key) : [...missing, m.key];
          return (
            <Link
              key={m.key}
              href={toggleHref(withCurrentVersion({ manque: next.join(",") || null }, !active))}
              aria-pressed={active}
              className={chipClass(active)}
            >
              {active ? `${m.label} ✕` : m.label}
            </Link>
          );
        })}
        {currentVersion && (
          <Link
            href={toggleHref({ version: sp.version === currentVersion.id ? null : currentVersion.id })}
            aria-pressed={sp.version === currentVersion.id}
            className={chipClass(sp.version === currentVersion.id)}
          >
            {sp.version === currentVersion.id
              ? `Version actuelle (${currentVersion.label}) ✕`
              : `Version actuelle (${currentVersion.label})`}
          </Link>
        )}
        <Link
          href={toggleHref({ streamer: sp.streamer === "1" ? null : "1" })}
          aria-pressed={sp.streamer === "1"}
          title="Persos dont le joueur a le badge « Streamer actif »"
          className={chipClass(sp.streamer === "1")}
        >
          {sp.streamer === "1" ? "Streamer actif ✕" : "Streamer actif"}
        </Link>
        {missing.length > 1 && (
          <span className="text-[12px] text-[#9AA0AA]">les fiches doivent manquer de tout ce qui est coché</span>
        )}
      </div>

      <CharactersTable
        versions={versions}
        players={players}
        rows={rows.map((c) => ({
          id: c.id,
          nom: c.nom,
          imageUrl: c.imageUrl,
          versions: c.versions,
          job: currentJob(c),
          player: c.player,
          etatVie: c.etatVie,
        }))}
      />

      <nav
        aria-label="Pagination"
        className="flex items-center justify-between gap-3 text-[13px] text-[#A3A8B3]"
      >
        <span>
          {total === 0
            ? "0"
            : `${(page - 1) * PER_PAGE + 1} – ${Math.min(page * PER_PAGE, total)}`}{" "}
          sur {total}
        </span>
        <span className="flex gap-2">
          {page > 1 && <ButtonLink href={qs(page - 1)}>← Précédent</ButtonLink>}
          {page < pages && (
            <ButtonLink href={qs(page + 1)}>Suivant →</ButtonLink>
          )}
        </span>
      </nav>
    </>
  );
}
