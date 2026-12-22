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
import GroupeTabs, { type GroupeTab } from "./GroupeTabs";
import { LoreEventList } from "@/app/_composents/lore/LoreTimeline";
import { getLoreByVersion } from "@/lib/lore";
import { withTwitchPreviews } from "@/lib/lore-twitch";
import ProposeGroupeEditButton from "@/app/_composents/proposal/ProposeGroupeEditButton";
import { notFound, permanentRedirect } from "next/navigation";


// Couleur de repli si un grade (ancien format) n'a pas encore de couleur propre.
const FALLBACK_COLOR = "#9AA0AA";
const NONE = "__none__";
/** Valeur de `?v=` pour afficher toutes les versions à la fois. */
const ALL = "toutes";

/** Couleur du groupe utilisable en texte sur le fond sombre : éclaircie si elle est trop foncée. */
function readableAccent(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum >= 0.3
    ? hex
    : `color-mix(in srgb, ${hex} ${Math.round(40 + lum * 150)}%, white)`;
}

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

// Persos dont ce groupe est un second métier actuel. Séparé aussi : table absente avant la migration.
const loadActuels = unstable_cache(
  async (groupeId: string) =>
    prisma.characterGroupeActuel
      .findMany({
        where: { characterGroupe: { groupeId } },
        select: { characterGroupe: { select: { characterId: true } } },
      })
      .then((rows) => rows.map((r) => r.characterGroupe.characterId))
      .catch(() => []),
  ["groupe-actuels"],
  { revalidate: 300, tags: ["wiki-data"] },
);

// Photo d'équipe (couverture). Séparée aussi : table absente avant la migration.
const loadPhoto = unstable_cache(
  async (groupeId: string) =>
    prisma.groupePhoto
      .findUnique({ where: { groupeId } })
      .then((p) => p?.imageUrl ?? null)
      .catch(() => null),
  ["groupe-photo"],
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

// Événements du Lore liés au groupe, par version.
const loadLore = unstable_cache(
  async (groupeId: string) => {
    const versions = (await getLoreByVersion())
      .map((v) => ({
        ...v,
        events: v.events.filter((e) => e.groupes.some((x) => x.id === groupeId)),
      }))
      .filter((v) => v.events.length > 0);
    return withTwitchPreviews(versions);
  },
  ["groupe-lore"],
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

  const [fiches, sections, lore, photo, actuels] = await Promise.all([
    loadFiches(g.id),
    g.type === "SERVICE_PUBLIC" ? loadSections(g.id) : Promise.resolve([]),
    loadLore(g.id).catch(() => []),
    loadPhoto(g.id),
    PARCOURS_TYPES.includes(g.type) ? loadActuels(g.id) : Promise.resolve([] as string[]),
  ]);
  const ficheOf = new Map(fiches.map((f) => [f.versionId, f]));
  const accent = g.color ?? "#2F6FEB";
  const accentText = readableAccent(accent);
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
  const allPeriods = { id: ALL, label: "Toutes", color: accent, members: g.members };
  const current = v === ALL ? allPeriods : (tabs.find((t) => t.id === v) ?? tabs[0] ?? allPeriods);
  const isAll = current.id === ALL;
  // Côté « parcours » (entreprises, services publics) ou côté « groupes » : chaque côté a son actuel,
  // le dernier passage dans l'ordre du perso. Qui a un autre actuel du même côté est parti,
  // sauf si ce groupe est son second métier actuel.
  const isParcours = PARCOURS_TYPES.includes(g.type);
  const hasLeft = (m: (typeof g.members)[number]) => {
    const last = (m.character.groupes ?? [])
      .filter((x) => PARCOURS_TYPES.includes(x.groupe.type) === isParcours)
      .sort((a, b) => a.ordre - b.ordre)
      .at(-1);
    return !!last && last.groupeId !== g.id && !actuels.includes(m.characterId);
  };
  // Lore de la page : la version affichée, ou toutes à la suite. Sans fiche pour la version affichée,
  // la description générale s'applique ; sur « Toutes », elle ouvre la page.
  const generalBlock = {
    id: null as string | null,
    color: accentText,
    histoire: description.histoire,
    dissous: !!description.dissolution.trim(),
    raison: description.dissolution, // ancien format (bloc caché), avant la migration
    events: [] as (typeof lore)[number]["events"],
  };
  const versionBlock = (id: string) => {
    const fiche = ficheOf.get(id);
    const events = lore.find((l) => l.id === id);
    return {
      id: id as string | null,
      color: fiche?.version.color ?? events?.color ?? accentText,
      histoire: fiche?.description?.trim() ? fiche.description : "",
      dissous: !!fiche?.dissous,
      raison: fiche?.raisonDissolution ?? "",
      events: events?.events ?? [],
    };
  };
  const currentFiche = ficheOf.get(current.id);
  const histoire = currentFiche?.description?.trim()
    ? currentFiche.description
    : description.histoire;
  const loreBlocks = (
    isAll
      ? [
          generalBlock,
          ...[...new Set([...fiches.map((f) => f.versionId), ...lore.map((l) => l.id)])]
            .sort((a, b) => versionRank(b) - versionRank(a))
            .map(versionBlock),
        ]
      : [
          currentFiche
            ? { ...versionBlock(current.id), histoire }
            : { ...generalBlock, id: current.id, color: current.color, events: versionBlock(current.id).events },
        ]
  ).filter((b) => b.histoire.trim() || b.dissous || b.events.length > 0);
  // Du lore existe dans une autre version que celle affichée.
  const loreElsewhere =
    !isAll &&
    (lore.some((l) => l.id !== current.id) ||
      fiches.some((f) => f.versionId !== current.id && (f.description?.trim() || f.dissous)));

  // Un perso qui a eu plusieurs passages dans ce groupe sur la même période (ex. retour après un autre job)
  // n'apparaît qu'une fois : on garde son passage le plus récent (grade, matricule, sections).
  const periodMembers = (() => {
    const latest = new Map<string, (typeof g.members)[number]>();
    for (const m of current.members) {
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
  const ranks: Rank[] = [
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
        .map((r) => ({ ...r, people: sortPeople(r.people) }));

  // Vue par sections (services publics) : un perso dans plusieurs sections apparaît dans chacune,
  // rangé par grade de la section (grades propres à chaque section).
  const sectionRanks: Rank[] = [];
  if (sections.length) {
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

  const memberCard = (
    m: (typeof g.members)[number],
    color: string,
    showGrade: boolean,
    showSections: boolean,
  ) => {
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
        style={{ borderLeftColor: color }}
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
  };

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
                    {r.people.map((m) => memberCard(m, r.color, showGrade, showSections))}
                  </div>
                </div>
        </Fragment>
        );
      })}
    </>
  );

  const membersCount = periodMembers.length;
  const kicker = [
    meta.kicker,
    g.categorie?.nom,
    g.statut && GROUPE_STATUT_LABEL[g.statut],
    g.juridiction && `Juridiction : ${GROUPE_JURIDICTION_LABEL[g.juridiction]}`,
    `${membersCount} membre${membersCount > 1 ? "s" : ""}${isAll ? "" : current.id === NONE ? " sans version" : ` en ${current.label}`}`,
  ].filter(Boolean);

  const gradeViews = [
    ...(g.grades.length > 0
      ? [
          {
            id: "grades",
            label: "Grades",
            content: <div className="flex flex-col gap-6">{renderRanks(ranks, false, true)}</div>,
          },
        ]
      : []),
    ...(sectionRanks.length > 0
      ? [
          {
            id: "sections",
            label: "Sections",
            content: <div className="flex flex-col gap-6">{renderRanks(sectionRanks, true)}</div>,
          },
        ]
      : []),
  ];

  const groupeTabs: GroupeTab[] = [
    {
      id: "membres",
      label: "Membres",
      members: true,
      views: [
        {
          id: "membres",
          label: "Membres",
          content:
            membersCount === 0 ? (
              <p className="m-0 text-[14px] text-[#9AA0AA]">
                {isAll ? "Aucun membre pour l’instant." : "Aucun membre sur cette version."}
              </p>
            ) : (
              // Du plus haut grade au plus bas, sans découpage.
              <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-2.5">
                {ranks.flatMap((r) => r.people.map((m) => memberCard(m, r.color, true, true)))}
              </div>
            ),
        },
      ],
    },
    ...(gradeViews.length > 0
      ? [
          {
            id: "grades",
            label: g.grades.length > 0 ? "Grades" : "Sections",
            members: true,
            views: gradeViews,
          },
        ]
      : []),
    {
      id: "lore",
      label: "Lore",
      views: [
        {
          id: "lore",
          label: "Lore",
          content: (
            <div className="flex flex-col gap-10">
              {loreBlocks.length === 0 && (
                <p className="m-0 text-[14px] text-[#9AA0AA]">
                  {isAll || !loreElsewhere
                    ? "Pas encore de lore pour ce groupe."
                    : `Pas de lore en ${current.label}.`}
                </p>
              )}
              {loreBlocks.map((b) => (
                <section key={b.id ?? "general"} className="flex flex-col gap-5">
                  {isAll && b.id && (
                    <h2
                      className={cn(anton.className, "m-0 text-[32px] font-normal uppercase leading-none")}
                      style={{ color: b.color }}
                    >
                      {b.id}
                    </h2>
                  )}
                  {b.histoire.trim() && (
                    <p className="m-0 max-w-3xl whitespace-pre-wrap wrap-break-word text-[16px] leading-relaxed text-[#D5D7DD]">
                      <MentionText text={b.histoire.replace(/\r\n?/g, "\n")} />
                    </p>
                  )}
                  {b.dissous && (
                    <aside className="max-w-3xl rounded-lg border border-[#5A2A2D] bg-[#1E1214] px-4 py-3">
                      <div className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#FF8A8E]">
                        {b.id && ficheOf.has(b.id) ? `Dissous en ${b.id}` : "Raison de la dissolution"}
                      </div>
                      {b.raison.trim() && (
                        <p className="m-0 mt-1 whitespace-pre-wrap wrap-break-word text-[15px] leading-relaxed text-[#E8D5D6]">
                          <MentionText text={b.raison} />
                        </p>
                      )}
                    </aside>
                  )}
                  {b.events.length > 0 && (
                    <LoreEventList events={b.events} color={b.color} className="max-w-3xl" />
                  )}
                </section>
              ))}
              {loreElsewhere && (
                <Link
                  href={`${groupeHref(g)}?v=${ALL}&onglet=lore`}
                  scroll={false}
                  className="self-start text-[14px] font-bold hover:underline"
                  style={{ color: accentText }}
                >
                  Voir le lore de toutes les versions →
                </Link>
              )}
            </div>
          ),
        },
      ],
    },
  ];

  return (
    <div className="min-h-full bg-[#0E0F12] text-[15px] leading-normal text-[#ECECEE]">
      {/* Couverture : la photo d'équipe en grand bandeau si elle existe, avec le logo posé dessus.
          Sinon le logo flouté remplit le bandeau et se fond dans la page. */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="absolute inset-0" style={{ background: `${accent}18` }}>
          {photo ? (
            <Image
              src={cloudinaryUrl(photo, "w_1920,c_limit,q_auto")}
              alt=""
              fill
              unoptimized
              priority
              sizes="100vw"
              className="object-cover object-[50%_35%]"
            />
          ) : g.imageUrl && (
            <Image
              src={cloudinaryUrl(g.imageUrl, "w_200,h_200,c_fill")}
              alt=""
              fill
              unoptimized
              sizes="100vw"
              className="scale-125 object-cover opacity-45 blur-2xl"
            />
          )}
          <div
            className={cn(
              "absolute inset-0 bg-linear-to-b to-[#0E0F12]",
              photo
                ? "from-[#0E0F12]/45 via-[#0E0F12]/20 via-40%"
                : "from-[#0E0F12]/30 via-[#0E0F12]/60",
            )}
          />
        </div>
        <div
          className={cn(
            "relative mx-auto flex max-w-295 flex-col gap-6 px-4 pb-8 pt-6 sm:px-5 sm:pb-10",
            photo && "min-h-90 justify-between sm:min-h-125",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/personnages?vue=groupes"
              className="text-[13px] text-[#C4C7CF] hover:text-[#ECECEE]"
            >
              ← Retour aux groupes
            </Link>
            <ProposeGroupeEditButton
              groupe={{
                id: g.id,
                nom: g.nom,
                imageUrl: g.imageUrl,
                photoUrl: photo,
                description: histoire,
                versionId: isAll || current.id === NONE ? null : current.id,
                grades: g.grades.map((gr) => ({ id: gr.id, nom: gr.nom, note: gr.note })),
              }}
            />
          </div>
          <div
            className={cn(
              "flex flex-col gap-4 sm:flex-row sm:gap-6",
              photo ? "sm:items-end" : "sm:items-center",
            )}
          >
            {/* Avec une photo, pas de carré d'initiales : seul un vrai logo se pose dessus. */}
            {(g.imageUrl || !photo) && (
            <span
              className={cn(
                "relative flex flex-none items-center justify-center overflow-hidden rounded-2xl",
                photo ? "h-20 w-20 sm:h-32 sm:w-32" : "h-28 w-28 sm:h-40 sm:w-40",
                g.imageUrl && (photo ? "bg-black/60" : "bg-black/30"),
              )}
              style={g.imageUrl ? undefined : { background: accent, color: onAccent }}
            >
              {g.imageUrl ? (
                <Image
                  src={cloudinaryUrl(g.imageUrl, "w_480,h_480,c_fit,q_auto")}
                  alt={`Logo ${g.nom}`}
                  fill
                  unoptimized
                  sizes="160px"
                  className="object-contain"
                />
              ) : (
                <span aria-hidden className={cn(anton.className, "text-[44px] sm:text-[60px]")}>
                  {g.nom.slice(0, 2).toUpperCase()}
                </span>
              )}
            </span>
            )}
            <div className="min-w-0">
              <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium uppercase tracking-[0.2em] text-[#C4C7CF] sm:text-[13px]">
                {kicker.join(" · ")}
                {g.dissous && (
                  <span className="rounded bg-[#5A2A2D] px-2 py-0.5 text-[11px] font-bold tracking-[0.1em] text-[#FFD9DA]">
                    Dissous
                  </span>
                )}
              </p>
              <h1
                className={cn(
                  anton.className,
                  "m-0 mt-2 wrap-break-word text-[clamp(44px,8vw,96px)] font-normal uppercase leading-[0.95]",
                )}
                style={{ color: accentText }}
              >
                {g.nom}
              </h1>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-295 px-4 pb-16 pt-2 sm:px-5">
        <GroupeTabs
          tabs={groupeTabs}
          versions={[
            ...tabs.map((t) => ({ id: t.id, label: t.label })),
            ...(tabs.length > 1 || loreElsewhere || isAll ? [{ id: ALL, label: "Toutes" }] : []),
          ]}
          currentVersion={current.id}
          accent={accentText}
          formerCount={formerCount}
          defaultFormer={formerCount > 0 && formerCount === membersCount}
        />
      </main>
    </div>
  );
}
