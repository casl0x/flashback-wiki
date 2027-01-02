import { ETAT_BADGE } from "@/app/_composents/characters/etat-badge";
import { MentionText } from "@/app/_composents/MentionText";
import { visibleCharacter } from "@/lib/hidden-characters";
import { readable, textOn } from "@/lib/color";
import { cloudinaryUrl, initials } from "@/lib/cloudinary";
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
import { cn, splitDescription, stripFormatting, stripMentions } from "@/lib/utils";
import { versionRank } from "@/lib/version-rank";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import Link from "next/link";
import { Fragment, cache } from "react";
import GroupeRelations, { type GroupeRelation } from "./GroupeRelations";
import GroupeTabs, { type GroupeTab } from "./GroupeTabs";
import { FALLBACK_COLOR, posterSize } from "@/app/_composents/v3/ui";
import BackLink from "@/app/_composents/ui/BackLink";
import { lienLabelFor } from "@/lib/groupe-lien-kinds";
import { getGroupeLiens } from "@/lib/groupe-liens";
import { getWikiData } from "@/lib/wiki-data";
import { ChevronLeft } from "lucide-react";
import ExpandableText from "@/app/_composents/lore/ExpandableText";
import { LoreEventList } from "@/app/_composents/lore/LoreTimeline";
import { getLoreByVersion } from "@/lib/lore";
import { withTwitchPreviews } from "@/lib/lore-twitch";
import ProposeGroupeEditButton from "@/app/_composents/proposal/ProposeGroupeEditButton";
import { notFound, permanentRedirect } from "next/navigation";


// Couleur de repli si un grade (ancien format) n'a pas encore de couleur propre.
const GRADE_COLOR = "#B9ABCF";
const NONE = "__none__";
/** Valeur de `?v=` pour afficher toutes les versions à la fois. */
const ALL = "toutes";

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
  ["groupe-lore-v3"],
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

  const [fiches, sections, lore, photo, actuels, liens] = await Promise.all([
    loadFiches(g.id),
    g.type === "SERVICE_PUBLIC" ? loadSections(g.id) : Promise.resolve([]),
    loadLore(g.id).catch(() => []),
    loadPhoto(g.id),
    PARCOURS_TYPES.includes(g.type) ? loadActuels(g.id) : Promise.resolve([] as string[]),
    getGroupeLiens().then((all) => all.filter((l) => l.a === g.id || l.b === g.id)),
  ]);
  const ficheOf = new Map(fiches.map((f) => [f.versionId, f]));
  const accent = g.color ?? FALLBACK_COLOR;
  const accentText = readable(accent);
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
        color: m.version?.color ?? "#D6CBE6",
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
          color: gr.color || GRADE_COLOR,
          note: gr.note?.trim() || null,
          people: onePerCharacter(
            periodMembers.filter((m) => m.gradeId === gr.id),
          ),
        })),
        {
          key: NONE,
          label: g.grades.length ? "Sans grade" : "Membres",
          plain: g.grades.length === 0,
          color: "#9486AB",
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
      const base = sc.color || GRADE_COLOR;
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
      sectionRanks.push({ key: NONE, label: "Membres", plain: true, color: "#9486AB", people: without, section: "Sans section" });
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
    // Grisé s'il n'est pas en vie (mort, parti, disparu, prison) ou a quitté le groupe.
    const faded = isFormer(m);
    const matricule = matriculeOf(m.matricule);
    // Court : en grand à droite de la carte ; long : sous le nom.
    const shortMatricule = matricule.length > 0 && matricule.length <= 4;
    const photoUrl = m.character.imageUrl;
    return (
      <Link
        key={m.id}
        href={`/personnages/${m.character.id}`}
        className={cn(
          "group flex min-h-26 items-stretch overflow-hidden rounded-md bg-panel text-foreground no-underline transition-colors hover:bg-raise",
          faded && cn("opacity-60 hover:opacity-100", HIDE_FORMER),
        )}
      >
        <span
          aria-hidden
          className="relative flex w-32 flex-none items-center justify-center overflow-hidden font-display text-[34px] uppercase"
          style={{ background: color, color: textOn(color) }}
        >
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cloudinaryUrl(photoUrl, "w_320,h_320,c_limit,q_auto")}
              alt=""
              loading="lazy"
              className={cn("absolute inset-0 h-full w-full object-contain", faded && "grayscale")}
            />
          ) : (
            initials(m.character.nom)
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3.5 py-3">
          <strong className="wrap-break-word text-[17px] leading-tight group-hover:underline">{m.character.nom}</strong>
          {showGrade && m.gradeId && gradeName.get(m.gradeId) && (
            <span className="text-[15px] leading-snug">{gradeName.get(m.gradeId)}</span>
          )}
          {showSections && sectionNamesOf(m.id).length > 0 && (
            <span className="text-[15px] leading-snug text-lilac">{sectionNamesOf(m.id).join(", ")}</span>
          )}
          {m.note?.trim() && <span className="text-[15px] leading-snug text-lilac">{m.note.trim()}</span>}
          {m.character.player && (
            <span className="text-[15px] leading-snug text-soft">joué par {m.character.player.pseudo}</span>
          )}
          {faded && (
            <span className="text-[14px] font-semibold leading-snug text-soft">
              {m.character.etatVie !== "EN_VIE" ? ETAT_BADGE[m.character.etatVie].label : "A quitté le groupe"}
            </span>
          )}
          {matricule && !shortMatricule && <span className="text-[15px] text-soft">Matricule {matricule}</span>}
        </span>
        {shortMatricule && (
          <span
            className="flex flex-none items-center pr-4 font-display text-[28px]"
            style={{ color: accentText }}
            title="Matricule"
          >
            {matricule}
          </span>
        )}
      </Link>
    );
  };

  const renderRanks = (list: Rank[], showGrade: boolean, showSections = false) => (
    <>
      {list.length === 0 && (
        <p className="m-0 text-[17px] text-soft">Aucun membre sur cette version.</p>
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
                "display m-0 mt-4 text-[32px] first:mt-0 sm:text-[38px]",
                sectionAllFormer && HIDE_FORMER,
              )}
            >
              {r.section}
            </h3>
          )}
                <div className={cn("grid grid-cols-1 gap-x-6 gap-y-3.5 border-t border-line pt-6 md:grid-cols-[170px_minmax(0,1fr)]", allFormer && HIDE_FORMER)}>
                  {/* Pas de colonne de grade quand il n'y en a pas : juste les membres. */}
                  {!r.plain && (
                    <div className="flex flex-col gap-1">
                      <span
                        className="display wrap-break-word text-[26px] sm:text-[30px]"
                        style={{ color: readable(r.color) }}
                      >
                        {r.label}
                      </span>
                      {r.note && (
                        <span className="text-[15px] leading-snug">{r.note}</span>
                      )}
                      {/* Le compteur suit l'interrupteur « Anciens » : sans eux, on ne compte que les membres affichés. */}
                      {(() => {
                        const total = r.people.length;
                        const active = r.people.filter((m) => !isFormer(m)).length;
                        const label = (n: number) => `${n} membre${n > 1 ? "s" : ""}`;
                        return active === total ? (
                          <span className="text-[15px] text-soft">{label(total)}</span>
                        ) : (
                          <>
                            <span className={cn("text-[15px] text-soft", HIDE_FORMER)}>{label(total)}</span>
                            <span className="hidden text-[15px] text-soft group-data-[anciens=off]/m:inline">
                              {label(active)}
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  )}
                  <div className={cn("grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3", r.plain && "md:col-span-2")}>
                    {r.people.map((m) => memberCard(m, r.color, showGrade, showSections))}
                  </div>
                </div>
        </Fragment>
        );
      })}
    </>
  );

  const membersCount = periodMembers.length;
  const kind = g.categorie?.nom || (g.statut && GROUPE_STATUT_LABEL[g.statut]);
  const facts = [
    `${membersCount} membre${membersCount > 1 ? "s" : ""}${isAll ? "" : current.id === NONE ? " sans version" : ` en ${current.label}`}`,
    g.type === "GROUPE" && kind ? kind : [meta.label, kind].filter(Boolean).join(", "),
    g.juridiction && `Juridiction : ${GROUPE_JURIDICTION_LABEL[g.juridiction]}`,
    tabs.length > 1 && tabs.at(-1)!.id !== NONE && `Présent depuis la ${tabs.at(-1)!.label}`,
  ].filter(Boolean);

  // Première phrase de la description, sous le nom.
  const plainText = stripFormatting(stripMentions(histoire)).replace(/\s+/g, " ").trim();
  const firstSentence = plainText.match(/^.{20,180}?[.!?…](?=\s|$)/)?.[0] ?? (plainText.length <= 180 ? plainText : null);

  // Relations : la version affichée ; sur « Toutes », la dernière version qui en a.
  const relVersion = isAll
    ? ([...new Set(liens.map((l) => l.versionId))].sort((a, b) => versionRank(b) - versionRank(a))[0] ?? null)
    : current.id === NONE
      ? null
      : current.id;
  const others = liens.length ? new Map((await getWikiData()).groupes.map((x) => [x.id, x])) : new Map();
  const relations: GroupeRelation[] = liens
    .filter((l) => l.versionId === relVersion)
    .flatMap((l) => {
      const otherId = l.a === g.id ? l.b : l.a;
      const o = others.get(otherId);
      if (!o) return [];
      // Le même lien dans la version précédente la plus proche, pour situer le changement.
      const prev = liens
        .filter(
          (x) => (x.a === otherId || x.b === otherId) && versionRank(x.versionId) < versionRank(l.versionId),
        )
        .sort((a, b) => versionRank(b.versionId) - versionRank(a.versionId))[0];
      return [
        {
          id: l.id,
          type: l.type,
          label: lienLabelFor(l, g.id),
          note: l.note,
          nom: o.nom,
          href: groupeHref(o),
          kind: (o.statut && GROUPE_STATUT_LABEL[o.statut as keyof typeof GROUPE_STATUT_LABEL]) || GROUPE_TYPE_META[o.type as GroupeType].label,
          color: o.color,
          before: !prev
            ? null
            : prev.type === l.type && lienLabelFor(prev, g.id) === lienLabelFor(l, g.id)
              ? `Déjà le cas en ${prev.versionId}`
              : `En ${prev.versionId} : ${lienLabelFor(prev, g.id).toLowerCase()}`,
        },
      ];
    });
  const relationsBlock = relVersion && (
    <GroupeRelations nom={g.nom} color={accent} version={relVersion} relations={relations} />
  );

  const title = (id: string, label: string, extra?: string) => (
    <h2 id={id} className="h2-v3 m-0 flex flex-wrap items-baseline gap-x-4">
      {label}
      {extra && <span className="font-serif text-[17px] normal-case text-soft">{extra}</span>}
    </h2>
  );
  const countText = `${membersCount} membre${membersCount > 1 ? "s" : ""}`;
  const noMember = (
    <p className="m-0 text-[17px] text-soft">
      {isAll ? "Aucun membre pour l’instant." : "Aucun membre sur cette version."}
    </p>
  );
  // Du plus haut grade au plus bas, sans découpage.
  const flatBlock = (
    <section className="flex flex-col gap-6">
      {title("membres-h", "Les membres", countText)}
      {membersCount === 0 ? (
        noMember
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {ranks.flatMap((r) => r.people.map((m) => memberCard(m, r.color === "#9486AB" ? accent : r.color, true, true)))}
        </div>
      )}
    </section>
  );
  const gradesBlock = g.grades.length > 0 && (
    <section className="flex flex-col gap-6">
      {title("grades-h", isParcours ? "Par grade" : "Qui commande qui", countText)}
      {renderRanks(ranks, false, true)}
    </section>
  );
  const sectionsBlock = sectionRanks.length > 0 && (
    <section className="flex flex-col gap-6">
      {title("sections-h", "Par section", countText)}
      {renderRanks(sectionRanks, true)}
    </section>
  );
  // « Leurs grands moments » : les événements du lore de la version, chacun ouvre la page Lore.
  const moments = loreBlocks.flatMap((b) =>
    b.events.map((e) => ({ e, version: b.id, color: b.color })),
  );
  const longStory = plainText.length > (firstSentence?.length ?? 0) + 2;

  const groupeTabs: GroupeTab[] = [
    {
      id: "tout",
      label: "Tout",
      members: true,
      content: (
        <div className="flex flex-col gap-16">
          {gradesBlock || flatBlock}
          {relations.length > 0 && relationsBlock}
          {longStory && (
            <section className="flex flex-col gap-5">
              {title("histoire-h", "Leur histoire")}
              <ExpandableText maxHeight={300} className="max-w-[68ch]">
                <p className="m-0 whitespace-pre-wrap wrap-break-word text-[18px] leading-[1.7]">
                  <MentionText text={histoire.replace(/\r\n?/g, "\n")} />
                </p>
              </ExpandableText>
            </section>
          )}
          {moments.length > 0 && (
            <section className="flex flex-col gap-6">
              {title("moments-h", "Leurs grands moments")}
              <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {moments.map(({ e, version, color }) => (
                  <li key={e.id}>
                    <Link
                      href={`/explorer/lore?${version ? `v=${encodeURIComponent(version)}&` : ""}e=${e.id}`}
                      className="flex h-full min-h-42 flex-col justify-between gap-6 rounded-md px-5 py-4.5 no-underline transition-[filter] hover:brightness-110"
                      style={{ background: color, color: textOn(color) }}
                    >
                      <strong className="display wrap-break-word text-[30px]">{e.titre}</strong>
                      <span className="font-bold">
                        {[version, e.clips.length > 0 && `${e.clips.length} clip${e.clips.length > 1 ? "s" : ""}`]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ),
    },
    ...(gradesBlock ? [{ id: "membres", label: "Membres", members: true, content: flatBlock }] : []),
    ...(gradesBlock ? [{ id: "grades", label: "Grades", members: true, content: gradesBlock }] : []),
    ...(sectionsBlock ? [{ id: "sections", label: "Sections", members: true, content: sectionsBlock }] : []),
    ...(liens.length > 0 && relationsBlock ? [{ id: "relations", label: "Relations", content: relationsBlock }] : []),
    {
      id: "lore",
      label: "Lore",
      content: (
            <div className="flex flex-col gap-10">
              {loreBlocks.length === 0 && (
                <p className="m-0 text-[17px] text-soft">
                  {isAll || !loreElsewhere
                    ? "Pas encore de lore pour ce groupe."
                    : `Pas de lore en ${current.label}.`}
                </p>
              )}
              {loreBlocks.map((b) => (
                <section key={b.id ?? "general"} className="flex flex-col gap-5">
                  {isAll && b.id && (
                    <h2
                      className={"display m-0 text-[44px]"}
                      style={{ color: readable(b.color) }}
                    >
                      {b.id}
                    </h2>
                  )}
                  {b.histoire.trim() && (
                    <p className="m-0 max-w-[68ch] whitespace-pre-wrap wrap-break-word text-[18px] leading-[1.7]">
                      <MentionText text={b.histoire.replace(/\r\n?/g, "\n")} />
                    </p>
                  )}
                  {b.dissous && (
                    <aside className="max-w-[68ch] rounded-md bg-[#FF8A8E] px-5 py-4 text-ink">
                      <div className="display text-[24px]">
                        {b.id && ficheOf.has(b.id) ? `Dissous en ${b.id}` : "Raison de la dissolution"}
                      </div>
                      {b.raison.trim() && (
                        <p className="m-0 mt-1 whitespace-pre-wrap wrap-break-word text-[17px] font-medium leading-relaxed [&_a]:text-ink">
                          <MentionText text={b.raison} />
                        </p>
                      )}
                    </aside>
                  )}
                  {b.events.length > 0 && (
                    <LoreEventList events={b.events} color={b.color} className="max-w-4xl" />
                  )}
                </section>
              ))}
              {loreElsewhere && (
                <Link
                  href={`${groupeHref(g)}?v=${ALL}&onglet=lore`}
                  scroll={false}
                  className="self-start font-bold text-lilac underline underline-offset-4 hover:text-white"
                >
                  Voir le lore de toutes les versions
                </Link>
              )}
            </div>
      ),
    },
  ];

  const logo = g.imageUrl;

  return (
    <div className="min-h-full text-[16px] leading-normal">
      <section className="relative overflow-hidden" style={{ background: accent, color: onAccent }}>
        <div className="wrap-v3 grid grid-cols-1 gap-x-10 lg:min-h-120 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col items-start pb-9 pt-5 lg:pb-12 lg:pt-7">
            <BackLink
              href="/personnages?vue=groupes"
              className="inline-flex min-h-11 items-center gap-1.5 font-bold no-underline hover:underline"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
              Retour
            </BackLink>
            <h1 className="poster-title m-0 mt-4 max-w-full lg:mt-auto" style={posterSize(g.nom, 176, 0.44)}>{g.nom}</h1>
            {firstSentence && (
              <p className="m-0 mt-4 max-w-140 text-[19px] font-medium leading-snug sm:text-[21px]">{firstSentence}</p>
            )}
            <p className="m-0 mt-5 flex flex-wrap gap-x-7 gap-y-1 text-[16px] font-bold sm:text-[17px]">
              {facts.map((f) => (
                <span key={String(f)}>{f}</span>
              ))}
              {g.dissous && <span className="rounded-sm bg-ink px-2.5 py-0.5 text-foreground">Dissous</span>}
            </p>
            <div className="mt-6 lg:mb-auto">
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
          </div>

          {photo ? (
            <div className="relative -mx-4 h-[62vw] overflow-hidden sm:-mx-6 lg:mx-0 lg:-mr-[max(24px,calc((100vw-1232px)/2))] lg:h-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cloudinaryUrl(photo, "w_1400,c_limit,q_auto")}
                alt={`Photo d’équipe de ${g.nom}`}
                className="absolute inset-0 h-full w-full object-cover object-[50%_35%]"
              />
              {logo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cloudinaryUrl(logo, "w_300,h_300,c_fit,q_auto")}
                  alt={`Logo ${g.nom}`}
                  className="absolute bottom-4 left-4 max-h-26 max-w-26 rounded-md bg-ink/80 object-contain p-2 sm:bottom-6 sm:left-6 sm:max-h-34 sm:max-w-34"
                />
              )}
            </div>
          ) : logo ? (
            <div className="flex items-center justify-center pb-9 lg:py-12">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cloudinaryUrl(logo, "w_900,h_900,c_fit,q_auto")}
                alt={`Logo ${g.nom}`}
                className="max-h-60 max-w-full rounded-md object-contain lg:max-h-90"
              />
            </div>
          ) : (
            <div
              aria-hidden
              className="hidden select-none items-center justify-end font-display text-[400px] uppercase leading-[0.8] opacity-15 lg:flex"
            >
              {g.nom.includes(" ") ? initials(g.nom) : g.nom.slice(0, 2)}
            </div>
          )}
        </div>
      </section>

      <main className="wrap-v3 pb-16 pt-8">
        <GroupeTabs
          tabs={groupeTabs}
          versions={[
            ...[...tabs].reverse().map((t) => ({ id: t.id, label: t.label, color: t.color })),
            ...(tabs.length > 1 || loreElsewhere || isAll ? [{ id: ALL, label: "Toutes" }] : []),
          ]}
          currentVersion={current.id}
          formerCount={formerCount}
          defaultFormer={formerCount > 0 && formerCount === membersCount}
        />
      </main>
    </div>
  );
}
