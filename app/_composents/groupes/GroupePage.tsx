import { MentionText } from "@/app/_composents/MentionText";
import { visibleCharacter } from "@/lib/hidden-characters";
import { textOn } from "@/app/_composents/characters/CharacterHero";
import { cloudinaryUrl } from "@/lib/cloudinary";
import {
  GROUPE_JURIDICTION_LABEL,
  GROUPE_STATUT_LABEL,
  GROUPE_TYPE_META,
  MATRICULE_TYPES,
  PARCOURS_TYPES,
  groupeHref,
  type GroupeType,
} from "@/lib/groupe-types";
import { prisma } from "@/lib/db";
import { anton } from "@/lib/fonts";
import { cn, splitDescription, stripFormatting, stripMentions } from "@/lib/utils";
import { versionRank } from "@/lib/version-rank";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { Fragment, cache } from "react";
import MembersView from "./MembersView";
import ProposeGroupeEditButton from "@/app/_composents/proposal/ProposeGroupeEditButton";
import { notFound, permanentRedirect } from "next/navigation";


// Couleur de repli si un grade (ancien format) n'a pas encore de couleur propre.
const FALLBACK_COLOR = "#9AA0AA";
const NONE = "__none__";

/** Un perso peut avoir plusieurs passages dans le groupe : une seule carte par rang. */
const onePerCharacter = <T extends { characterId: string }>(list: T[]): T[] => {
  const seen = new Set<string>();
  return list.filter((m) => !seen.has(m.characterId) && !!seen.add(m.characterId));
};

// `cache` (React) : partagé entre generateMetadata et la page (une seule lecture par requête).
export const loadGroupe = cache(unstable_cache(
  async (slug: string) =>
    prisma.groupe.findUnique({
      where: { slug },
      include: {
        grades: { orderBy: { ordre: "asc" } },
        categorie: { select: { nom: true } },
        members: {
          where: { character: visibleCharacter },
          include: {
            version: { select: { id: true, label: true, color: true } },
            character: {
              select: {
                id: true,
                nom: true,
                imageUrl: true,
                etatVie: true,
                player: { select: { pseudo: true } },
                // Pour savoir si le groupe est toujours le « actuel » du perso.
                groupes: {
                  select: {
                    groupeId: true,
                    ordre: true,
                    groupe: { select: { type: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
  ["groupe-page-v3"],
  { revalidate: 300, tags: ["wiki-data"] },
));

// Fiches par version (description, dissous, raison). Séparées de `loadGroupe` : tant que la migration
// n'est pas appliquée la table n'existe pas, et la page du groupe doit continuer à s'afficher.
const loadFiches = unstable_cache(
  async (groupeId: string) =>
    prisma.groupeVersion
      .findMany({
        where: { groupeId },
        select: {
          versionId: true,
          description: true,
          dissous: true,
          raisonDissolution: true,
          version: { select: { color: true } },
        },
      })
      .catch(() => []),
  ["groupe-fiches"],
  { revalidate: 300, tags: ["wiki-data"] },
);

// Sections d'un service public et appartenance des membres. Séparé aussi : table absente avant la migration.
const loadSections = unstable_cache(
  async (groupeId: string) =>
    prisma.groupeSection
      .findMany({
        where: { groupeId },
        orderBy: { ordre: "asc" },
        select: {
          id: true,
          nom: true,
          color: true,
          grades: { orderBy: { ordre: "asc" }, select: { id: true, nom: true, color: true } },
          members: { select: { characterGroupeId: true, gradeId: true } },
        },
      })
      .catch(() => []),
  ["groupe-sections"],
  { revalidate: 300, tags: ["wiki-data"] },
);

export async function groupeMetadata(
  slug: string,
  type: GroupeType,
): Promise<Metadata> {
  const g = await loadGroupe(slug);
  if (!g || g.type !== type) {
    return { title: `${GROUPE_TYPE_META[type].label} introuvable – Flashback Wiki`, robots: { index: false } };
  }
  const title = `${g.nom} – Flashback Wiki`;
  const description =
    stripFormatting(stripMentions(splitDescription(g.description).histoire))
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160) ||
    `${GROUPE_TYPE_META[type].label} ${g.nom} sur Flashback Wiki : membres, parcours et historique.`;
  return { title, description, openGraph: { title, description } };
}

/** Page d'un groupe, d'une entreprise ou d'un service public (même rendu). */
export default async function GroupePage({
  slug,
  v,
  type,
}: {
  slug: string;
  v?: string;
  type: GroupeType;
}) {
  const g = await loadGroupe(slug);
  if (!g) notFound();
  // Une entreprise ouverte via /groupes/… (ou l'inverse) est redirigée vers sa vraie section.
  if (g.type !== type) {
    permanentRedirect(`${groupeHref(g)}${v ? `?v=${encodeURIComponent(v)}` : ""}`);
  }
  const meta = GROUPE_TYPE_META[g.type];

  const [fiches, sections] = await Promise.all([
    loadFiches(g.id),
    g.type === "SERVICE_PUBLIC" ? loadSections(g.id) : Promise.resolve([]),
  ]);
  const ficheOf = new Map(fiches.map((f) => [f.versionId, f]));
  const accent = g.color ?? "#2F6FEB";
  const description = splitDescription(g.description);
  // Le matricule n'existe que pour les services publics (les autres types l'ignorent).
  const matriculeOf = (value: string | null) =>
    MATRICULE_TYPES.includes(g.type) ? (value?.trim() ?? "") : "";
  const onAccent = textOn(accent);

  // Périodes (versions) où le groupe a des membres, la plus récente d'abord.
  const periods = new Map<
    string,
    { id: string; label: string; color: string; members: typeof g.members }
  >();
  for (const m of g.members) {
    const key = m.version?.id ?? NONE;
    if (!periods.has(key)) {
      periods.set(key, {
        id: key,
        label: m.version?.id ?? "Sans version",
        color: m.version?.color ?? "#C4C7CF",
        members: [],
      });
    }
    periods.get(key)!.members.push(m);
  }
  // Une version renseignée (ex. dissolution) a son onglet même sans membre.
  for (const f of fiches) {
    if (!periods.has(f.versionId)) {
      periods.set(f.versionId, {
        id: f.versionId,
        label: f.versionId,
        color: f.version.color,
        members: [],
      });
    }
  }
  const tabs = [...periods.values()].sort(
    (a, b) =>
      versionRank(b.id === NONE ? null : b.id) -
      versionRank(a.id === NONE ? null : a.id),
  );
  const current = tabs.find((t) => t.id === v) ?? tabs[0];
  // Côté « parcours » (entreprises, services publics) ou côté « groupes » : chaque côté a son actuel,
  // le dernier passage dans l'ordre du perso. Qui a un autre actuel du même côté est parti.
  const isParcours = PARCOURS_TYPES.includes(g.type);
  const hasLeft = (m: (typeof g.members)[number]) => {
    const last = (m.character.groupes ?? [])
      .filter((x) => PARCOURS_TYPES.includes(x.groupe.type) === isParcours)
      .sort((a, b) => a.ordre - b.ordre)
      .at(-1);
    return !!last && last.groupeId !== g.id;
  };
  // Description et dissolution de la version affichée ; sans fiche, la description générale s'applique.
  const fiche = current ? ficheOf.get(current.id) : undefined;
  const histoire = fiche?.description?.trim()
    ? fiche.description
    : description.histoire;
  const dissolution = fiche?.dissous
    ? (fiche.raisonDissolution ?? "")
    : fiche
      ? ""
      : description.dissolution; // ancien format (bloc caché), avant la migration
  const showDissolution = fiche ? fiche.dissous : !!description.dissolution.trim();
  const totalMembers = new Set(g.members.map((m) => m.characterId)).size;

  // Un perso qui a eu plusieurs passages dans ce groupe sur la même période (ex. retour après un autre job)
  // n'apparaît qu'une fois : on garde son passage le plus récent (grade, matricule, sections).
  const periodMembers = (() => {
    const latest = new Map<string, (typeof g.members)[number]>();
    for (const m of current?.members ?? []) {
      const prev = latest.get(m.characterId);
      if (!prev || m.ordre >= prev.ordre) latest.set(m.characterId, m);
    }
    return [...latest.values()];
  })();
  const sortPeople = <T extends { matricule: string | null; character: { nom: string } }>(list: T[]): T[] =>
    [...list].sort(
      (a, b) =>
        (matriculeOf(a.matricule) ? Number(a.matricule) || 9999 : 9999) -
          (matriculeOf(b.matricule) ? Number(b.matricule) || 9999 : 9999) ||
        a.character.nom.localeCompare(b.character.nom, "fr"),
    );
  type Rank = {
    key: string;
    label: string;
    color: string;
    people: typeof g.members;
    section?: string;
    plain?: boolean;
    /** Courte explication du grade, affichée sous son nom. */
    note?: string | null;
  };

  // Hiérarchie de la période : une rangée par grade (ordre défini dans l'admin), puis « Sans grade ».
  const ranks: Rank[] = current
    ? [
        ...g.grades.map((gr) => ({
          key: gr.id,
          label: gr.nom,
          color: gr.color || FALLBACK_COLOR,
          note: gr.note?.trim() || null,
          people: onePerCharacter(
            periodMembers.filter((m) => m.gradeId === gr.id),
          ),
        })),
        {
          key: NONE,
          label: g.grades.length ? "Sans grade" : "Membres",
          plain: g.grades.length === 0,
          color: "#6E7380",
          people: onePerCharacter(
            periodMembers.filter(
              (m) => !m.gradeId || !g.grades.some((gr) => gr.id === m.gradeId),
            ),
          ),
        },
      ]
        .filter((r) => r.people.length > 0)
        .map((r) => ({ ...r, people: sortPeople(r.people) }))
    : [];

  // Vue par sections (services publics) : un perso dans plusieurs sections apparaît dans chacune,
  // rangé par grade de la section (grades propres à chaque section).
  const sectionRanks: Rank[] = [];
  if (current && sections.length) {
    for (const sc of sections) {
      const gradeOfMember = new Map(sc.members.map((x) => [x.characterGroupeId, x.gradeId]));
      const inSection = sortPeople(onePerCharacter(periodMembers.filter((m) => gradeOfMember.has(m.id))));
      if (inSection.length === 0) continue;
      const base = sc.color || FALLBACK_COLOR;
      let rest = inSection;
      for (const gr of sc.grades) {
        const people = inSection.filter((m) => gradeOfMember.get(m.id) === gr.id);
        if (people.length === 0) continue;
        rest = rest.filter((m) => !people.includes(m));
        sectionRanks.push({ key: `${sc.id}-${gr.id}`, label: gr.nom, color: gr.color || base, people, section: sc.nom });
      }
      if (rest.length) {
        sectionRanks.push({
          key: `${sc.id}-none`,
          label: sc.grades.length ? "Sans grade" : "Membres",
          plain: sc.grades.length === 0,
          color: base,
          people: rest,
          section: sc.nom,
        });
      }
    }
    const without = sortPeople(
      onePerCharacter(
        periodMembers.filter((m) => !sections.some((sc) => sc.members.some((x) => x.characterGroupeId === m.id))),
      ),
    );
    if (without.length) {
      sectionRanks.push({ key: NONE, label: "Membres", plain: true, color: "#6E7380", people: without, section: "Sans section" });
    }
  }
  const gradeName = new Map(g.grades.map((gr) => [gr.id, gr.nom]));

  // « Ancien » : le joueur ne joue plus ce perso (mort, parti, disparu, prison) ou il a quitté le groupe.
  const isFormer = (m: (typeof g.members)[number]) => m.character.etatVie !== "EN_VIE" || hasLeft(m);
  const formerCount = periodMembers.filter(isFormer).length;
  const HIDE_FORMER = "group-data-[anciens=off]/m:hidden";

  // Noms des sections d'un passage (pour les persos sans grade : on montre la section à la place).
  const sectionNamesOf = (membershipId: string) =>
    sections.filter((sc) => sc.members.some((x) => x.characterGroupeId === membershipId)).map((sc) => sc.nom);

  const renderRanks = (list: Rank[], showGrade: boolean, showSections = false) => (
    <>
      {list.length === 0 && (
        <p className="m-0 text-[14px] text-[#9AA0AA]">Aucun membre sur cette version.</p>
      )}
      {list.map((r, idx) => {
        const allFormer = r.people.every(isFormer);
        // Titre de section : masqué avec l'interrupteur éteint quand toutes les rangées de la section sont d'anciens.
        const sectionAllFormer =
          !!r.section && list.filter((x) => x.section === r.section).every((x) => x.people.every(isFormer));
        return (
        <Fragment key={r.key}>
          {r.section && r.section !== list[idx - 1]?.section && (
            <h3
              className={cn(
                "m-0 mt-2 border-b border-[#23262D] pb-1.5 text-[18px] font-bold text-[#ECECEE]",
                sectionAllFormer && HIDE_FORMER,
              )}
            >
              {r.section}
            </h3>
          )}
                <div className={cn("flex flex-wrap items-start gap-4", allFormer && HIDE_FORMER)}>
                  {/* Pas de colonne de grade quand il n'y en a pas : juste les membres. */}
                  {!r.plain && (
                    <div className="flex flex-[0_0_150px] flex-col pt-1.5">
                      <span
                        className="text-[13px] font-bold uppercase tracking-widest"
                        style={{ color: r.color }}
                      >
                        {r.label}
                      </span>
                      {r.note && (
                        <span className="text-[12px] leading-snug text-[#C4C7CF]">{r.note}</span>
                      )}
                      {/* Le compteur suit l'interrupteur « Anciens » : sans eux, on ne compte que les membres affichés. */}
                      {(() => {
                        const total = r.people.length;
                        const active = r.people.filter((m) => !isFormer(m)).length;
                        const label = (n: number) => `${n} membre${n > 1 ? "s" : ""}`;
                        return active === total ? (
                          <span className="text-[12px] text-[#9AA0AA]">{label(total)}</span>
                        ) : (
                          <>
                            <span className={cn("text-[12px] text-[#9AA0AA]", HIDE_FORMER)}>{label(total)}</span>
                            <span className="hidden text-[12px] text-[#9AA0AA] group-data-[anciens=off]/m:inline">
                              {label(active)}
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  )}
                  <div className="grid min-w-0 flex-[999_1_400px] grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-2.5">
                    {r.people.map((m) => {
                      const dead = m.character.etatVie === "MORT";
                      // Grisé s'il n'est pas en vie (mort, parti, disparu, prison) ou a quitté le groupe ;
                      // seule la croix reste réservée aux morts.
                      const faded = isFormer(m);
                      const matricule = matriculeOf(m.matricule);
                      // Court : dans le rond ; long : sous le nom (le rond garde la photo).
                      const shortMatricule = matricule.length > 0 && matricule.length <= 4;
                      return (
                        <Link
                          key={m.id}
                          href={`/personnages/${m.character.id}`}
                          className={cn(
                            "flex min-h-16 items-center gap-3 rounded-[10px] border border-l-[3px] border-[#23262D] px-3 py-2.5 hover:bg-[#1A1D23]",
                            faded ? cn("bg-[#131316] opacity-50 hover:opacity-80", HIDE_FORMER) : "bg-[#15171B]",
                          )}
                          style={{ borderLeftColor: r.color }}
                        >
                          <span
                            aria-hidden
                            className={cn(
                              "relative flex h-10 w-10 flex-none items-center justify-center overflow-hidden rounded-full bg-[#2B2E35] text-[15px] text-[#C4C7CF]",
                              anton.className,
                            )}
                          >
                            {shortMatricule ? (
                              matricule
                            ) : m.character.imageUrl ? (
                              <Image
                                src={cloudinaryUrl(
                                  m.character.imageUrl,
                                  "w_80,h_80,c_fill,g_face",
                                )}
                                alt=""
                                fill
                                unoptimized
                                sizes="40px"
                                className={cn(
                                  "object-cover",
                                  faded && "grayscale",
                                )}
                              />
                            ) : (
                              m.character.nom.slice(0, 1)
                            )}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-[14px] font-semibold leading-tight">
                              {m.character.nom}
                              {dead && (
                                <span
                                  className="ml-1 text-[#FF8A8E]"
                                  aria-label="mort"
                                >
                                  {"✝\uFE0E"}
                                </span>
                              )}
                            </span>
                            {showSections && !m.gradeId && sectionNamesOf(m.id).length > 0 && (
                              <span className="text-[12px] text-[#C4C7CF]">
                                {sectionNamesOf(m.id).join(" · ")}
                              </span>
                            )}
                            {showGrade && m.gradeId && gradeName.get(m.gradeId) && (
                              <span className="text-[12px] text-[#C4C7CF]">
                                {gradeName.get(m.gradeId)}
                              </span>
                            )}
                            {matricule && !shortMatricule && (
                              <span className="text-[12px] text-[#C4C7CF]">
                                {matricule}
                              </span>
                            )}
                            {m.note?.trim() && (
                              <span className="text-[12px] italic leading-snug text-[#C4C7CF]">
                                {m.note.trim()}
                              </span>
                            )}
                            {m.character.player && (
                              <span className="text-[12px] text-[#9AA0AA]">
                                Joué par {m.character.player.pseudo}
                              </span>
                            )}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
        </Fragment>
        );
      })}
    </>
  );

  return (
    <div className="min-h-full bg-[#0E0F12] text-[15px] leading-normal text-[#ECECEE]">
      <section style={{ background: accent, color: onAccent }}>
        <div className="mx-auto flex max-w-295 flex-wrap items-end justify-between gap-6 px-4 pb-8 pt-10 sm:px-5 sm:pb-10 sm:pt-14">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5.5">
            <span className="relative flex h-18 w-18 flex-none items-center justify-center overflow-hidden rounded-2xl bg-black/25 sm:h-26 sm:w-26">
              {g.imageUrl ? (
                <Image
                  src={cloudinaryUrl(
                    g.imageUrl,
                    "w_240,h_240,c_pad,b_transparent",
                  )}
                  alt=""
                  fill
                  unoptimized
                  sizes="104px"
                  className="object-contain p-2"
                />
              ) : (
                <span
                  className={cn(
                    anton.className,
                    "text-[28px] opacity-70 sm:text-[40px]",
                  )}
                >
                  {g.nom.slice(0, 2).toUpperCase()}
                </span>
              )}
            </span>
            <div className="min-w-0">
              <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] opacity-80 sm:text-[13px]">
                {meta.kicker}
              </p>
              <h1
                className={cn(
                  anton.className,
                  "m-0 wrap-break-words text-[clamp(52px,10vw,120px)] font-normal leading-[0.9]",
                )}
              >
                {g.nom}
              </h1>
              {(g.categorie || g.statut || g.juridiction || g.dissous) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {/* Catégorie d'abord : celle du groupe (entreprise, service public) ou son statut (groupe). */}
                  {g.categorie && (
                    <span className="rounded bg-black/25 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] sm:text-[12px]">
                      {g.categorie.nom}
                    </span>
                  )}
                  {g.statut && (
                    <span className="rounded bg-black/25 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] sm:text-[12px]">
                      {GROUPE_STATUT_LABEL[g.statut]}
                    </span>
                  )}
                  {g.juridiction && (
                    <span className="rounded bg-black/25 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] sm:text-[12px]">
                      Juridiction : {GROUPE_JURIDICTION_LABEL[g.juridiction]}
                    </span>
                  )}
                  {g.dissous && (
                    <span className="rounded bg-black/45 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] sm:text-[12px]">
                      Dissous
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-8">
            <div className="flex flex-col">
              <span className={cn(anton.className, "text-[40px] leading-none")}>
                {totalMembers}
              </span>
              <span className="text-[12px] uppercase tracking-widest opacity-80">
                Membres
              </span>
            </div>
            <div className="flex flex-col">
              <span className={cn(anton.className, "text-[40px] leading-none")}>
                {tabs.filter((t) => t.id !== NONE).length}
              </span>
              <span className="text-[12px] uppercase tracking-widest opacity-80">
                Périodes
              </span>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto flex max-w-295 flex-col gap-8 px-4 pb-16 pt-6 sm:px-5 sm:pt-7">
        <div className="-mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link href="/personnages?vue=groupes" className="text-[13px] text-[#A3A8B3] hover:text-[#ECECEE]">
            ← Retour aux groupes
          </Link>
          <ProposeGroupeEditButton
            groupe={{
              id: g.id,
              nom: g.nom,
              imageUrl: g.imageUrl,
              description: histoire,
              versionId: current?.id ?? null,
              grades: g.grades.map((gr) => ({ id: gr.id, nom: gr.nom, note: gr.note })),
            }}
          />
        </div>

        {histoire.trim() && (
          <p className="m-0 max-w-3xl whitespace-pre-wrap wrap-break-word text-[16px] leading-relaxed text-[#D5D7DD]">
            <MentionText text={histoire.replace(/\r\n?/g, "\n")} />
          </p>
        )}

        {tabs.length === 0 ? (
          <p className="m-0 rounded-xl border border-dashed border-[#3A3E47] p-8 text-center text-[#9AA0AA]">
            Aucun membre pour l’instant.
          </p>
        ) : (
          <>
            <nav
              aria-label="Version"
              className="-mx-4 flex gap-2 overflow-x-auto border-b border-[#23262D] px-4 pb-3.5 sm:mx-0 sm:flex-wrap sm:px-0"
            >
              {tabs.map((t) => {
                const on = t.id === current.id;
                return (
                  <Link
                    key={t.id}
                    href={`${groupeHref(g)}?v=${t.id}`}
                    scroll={false}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 flex-none items-center gap-1 rounded-lg border px-4 text-[14px] font-bold",
                      on
                        ? "border-[#ECECEE] bg-[#ECECEE] text-[#0E0F12]"
                        : "border-[#3A3E47] text-[#C4C7CF] hover:border-[#6E7380]",
                    )}
                  >
                    {!on && (
                      <span
                        aria-hidden
                        className="mr-1 h-2 w-2 rounded-full"
                        style={{ background: t.color }}
                      />
                    )}
                    {t.label}
                    <span className="font-medium opacity-80">
                      · {new Set(t.members.map((m) => m.characterId)).size}
                    </span>
                  </Link>
                );
              })}
            </nav>

            {showDissolution && (
              <aside className="max-w-3xl rounded-lg border border-[#5A2A2D] border-l-4 border-l-[#E5484D] bg-[#1E1214] px-4 py-3">
                <div className="mb-1 text-[12px] font-bold uppercase tracking-[0.06em] text-[#FF8A8E]">
                  {fiche ? `Dissous en ${current?.label}` : "Raison de la dissolution"}
                </div>
                {dissolution.trim() && (
                  <p className="m-0 whitespace-pre-wrap wrap-break-word text-[15px] leading-relaxed text-[#E8D5D6]">
                    <MentionText text={dissolution} />
                  </p>
                )}
              </aside>
            )}

            <MembersView
              key={current.id}
              title={`${g.grades.length ? "Hiérarchie" : "Membres"} · ${current.label}`}
              grades={
                sectionRanks.length > 0 && g.grades.length === 0 ? null : (
                  <div className="flex flex-col gap-6">{renderRanks(ranks, false, true)}</div>
                )
              }
              sections={
                sectionRanks.length > 0 ? (
                  <div className="flex flex-col gap-6">{renderRanks(sectionRanks, true)}</div>
                ) : null
              }
              formerCount={formerCount}
              defaultFormer={formerCount > 0 && formerCount === periodMembers.length}
            />
          </>
        )}
      </main>
    </div>
  );
}
