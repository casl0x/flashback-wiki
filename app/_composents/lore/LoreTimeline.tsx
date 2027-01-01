import type { LoreEventView } from "@/lib/lore";
import { textOn } from "@/lib/color";
import { cn } from "@/lib/utils";
import Link from "next/link";
import ClipRow from "./ClipRow";
import ExpandableText from "./ExpandableText";
import LoreProposeButton from "./LoreProposeButton";
import LoreText from "./LoreText";

/** Frise verticale d'événements (page d'un groupe) ; `color` est la couleur de leur version. */
export function LoreEventList({
  events,
  color,
  versionId,
  className,
}: {
  events: LoreEventView[];
  color: string;
  /** Version des événements : avec elle, chaque carte propose « Proposer une modification ». */
  versionId?: string;
  className?: string;
}) {
  return (
    <ol
      className={cn("m-0 ml-3 flex list-none flex-col gap-5 border-l-[6px] border-(--c) p-0 pl-6 sm:pl-8", className)}
      style={{ "--c": color } as React.CSSProperties}
    >
      {events.map((e) =>
        e.kind === "TEXT" ? (
          <li key={e.id} className="rounded-md bg-panel p-5">
            <h3 className="display m-0 mb-3 text-[28px]">{e.titre}</h3>
            {e.contenu && (
              <ExpandableText maxHeight={230}>
                <LoreText text={e.contenu} />
              </ExpandableText>
            )}
          </li>
        ) : (
          <EventCard key={e.id} event={e} color={color} versionId={versionId} />
        ),
      )}
    </ol>
  );
}

function EventCard({
  event: e,
  color,
  versionId,
}: {
  event: LoreEventView;
  color: string;
  versionId?: string;
}) {
  return (
    <li className="relative">
      <span
        aria-hidden
        className={cn(
          "absolute rounded-full border-[6px] border-(--c)",
          e.major ? "-left-[42px] top-4 h-7.5 w-7.5 bg-(--c) sm:-left-[50px]" : "-left-[37px] top-5 h-5 w-5 bg-ink sm:-left-[45px]",
        )}
      />
      <article className="overflow-hidden rounded-md bg-panel">
        <h3
          className={cn("display m-0 px-5 py-4 wrap-break-word", e.major ? "text-[32px]" : "pb-0 text-[26px]")}
          style={e.major ? { background: color, color: textOn(color) } : undefined}
        >
          {e.titre}
        </h3>
        <div className="flex flex-col gap-4 p-5">
          {e.resume.trim() && (
            <ExpandableText maxHeight={150}>
              <LoreText text={e.resume} />
            </ExpandableText>
          )}
          <LoreTags event={e} />
          <ClipRow clips={e.clips} color={color} />
          {versionId && (
            <div>
              <LoreProposeButton event={toEditTarget(e, versionId)} />
            </div>
          )}
        </div>
      </article>
    </li>
  );
}

/** Persos et groupes liés, en liens simples. */
function LoreTags({ event: e }: { event: LoreEventView }) {
  const all = [...e.characters, ...e.groupes];
  if (all.length === 0) return null;
  return (
    <p className="m-0 flex flex-wrap gap-2">
      {all.map((x) => (
        <Link
          key={x.id}
          href={x.href}
          className="inline-flex min-h-9 items-center rounded-md bg-raise px-3 text-[15px] font-semibold text-foreground no-underline hover:bg-line"
        >
          {x.nom}
        </Link>
      ))}
    </p>
  );
}

/** Données du formulaire « Proposer une modification » d'un événement. */
export const toEditTarget = (e: LoreEventView, versionId: string) => ({
  id: e.id,
  versionId,
  titre: e.titre,
  resume: e.resume,
  clips: e.clips.map((c) => ({ url: c.url, titre: c.titre })),
  characters: e.characters.map((c) => ({ id: c.id, nom: c.nom })),
  groupes: e.groupes.map((g) => g.nom),
});
