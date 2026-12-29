import { anton } from "@/lib/fonts";
import type { LoreEventView, LoreVersionView } from "@/lib/lore";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { cloudinaryUrl } from "@/lib/cloudinary";
import ClipRow from "./ClipRow";
import LoreSlider from "./LoreSlider";
import ExpandableText from "./ExpandableText";
import LoreProposeButton from "./LoreProposeButton";
import LoreText from "./LoreText";

const mix = (c: string, pct: number) =>
  `color-mix(in srgb, ${c} ${pct}%, transparent)`;

/** Page Lore : slider de versions ; le contenu de la version choisie est une frise verticale. */
export default function LoreTimeline({
  versions,
  initialId,
}: {
  versions: LoreVersionView[];
  initialId?: string;
}) {
  return (
    <LoreSlider
      initialId={initialId}
      versions={versions.map((v) => ({
        id: v.id,
        label: v.label,
        color: v.color,
        imageUrl: v.imageUrl ? cloudinaryUrl(v.imageUrl, "w_700,h_380,c_fill") : null,
        enCours: v.enCours,
        count: countLabel(v.events),
        pane: (
          <section>
            <div className="flex items-baseline gap-4 border-b border-[#1c1e24] pb-3">
              <h2
                className={cn(anton.className, "m-0 text-[clamp(40px,7vw,64px)] font-normal uppercase leading-none text-(--c)")}
              >
                {v.id}
              </h2>
              <span className="text-[13px] uppercase tracking-[0.2em] text-[#8D93A0]">
                {countLabel(v.events)}
              </span>
            </div>
            <LoreEventList events={v.events} color={v.color} versionId={v.id} className="mt-6" />
          </section>
        ),
      }))}
    />
  );
}

/** Frise verticale d'événements ; `color` est la couleur de leur version. */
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
      className={cn("m-0 ml-2.5 list-none border-l-2 border-(--c) p-0 pl-5 sm:pl-7", className)}
      style={{ "--c": color } as React.CSSProperties}
    >
      {events.map((e) =>
        e.kind === "TEXT" ? (
          <TextBlock key={e.id} event={e} />
        ) : (
          <EventCard key={e.id} event={e} color={color} versionId={versionId} />
        ),
      )}
    </ol>
  );
}

function countLabel(entries: LoreEventView[]) {
  const texts = entries.filter((e) => e.kind === "TEXT").length;
  const events = entries.length - texts;
  const parts: string[] = [];
  if (events > 0) parts.push(`${events} événement${events > 1 ? "s" : ""}`);
  if (texts > 0) parts.push(`${texts} texte${texts > 1 ? "s" : ""}`);
  return parts.join(" · ");
}

/** Lore hors gameplay : texte mis en forme, sans point de frise, clips ni étiquettes. */
function TextBlock({ event: e }: { event: LoreEventView }) {
  return (
    <li className="relative mb-5">
      <article className="rounded-xl border border-dashed border-[#2a2d35] p-4 sm:px-5 sm:py-5">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-(--c)">
          Lore
        </span>
        <h3
          className={cn(
            anton.className,
            "m-0 mt-1.5 mb-3 text-[clamp(22px,3.4vw,30px)] font-normal uppercase leading-tight text-[#ECECEE]",
          )}
        >
          {e.titre}
        </h3>
        {e.contenu && (
          <ExpandableText maxHeight={230}>
            <LoreText text={e.contenu} />
          </ExpandableText>
        )}
      </article>
    </li>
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
    <li className="relative mb-5">
      <span
        aria-hidden
        className={cn(
          "absolute top-5.5 -left-[29px] h-3.5 w-3.5 rounded-full border-2 border-(--c) sm:-left-[37px]",
          e.major ? "bg-(--c)" : "bg-[#080808]",
        )}
        style={e.major ? { boxShadow: `0 0 0 5px ${mix(color, 25)}` } : undefined}
      />
      <article
        className={cn(
          "rounded-xl border p-4 sm:px-5",
          e.major ? "border-[#1c1e24]" : "border-[#1c1e24] bg-[#0f1014]",
        )}
        style={
          e.major
            ? {
                borderColor: `color-mix(in srgb, ${color} 55%, #1c1e24)`,
                background: `linear-gradient(135deg, color-mix(in srgb, ${color} 10%, #0f1014), #0f1014 60%)`,
              }
            : undefined
        }
      >
        {e.major && (
          <span className="inline-block rounded-full bg-(--c) px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#0b0b0e]">
            Majeur
          </span>
        )}
        <h3
          className={cn(
            anton.className,
            "m-0 font-normal uppercase leading-tight text-[#ECECEE]",
            e.major ? "mt-2 text-[clamp(22px,3.4vw,30px)]" : "text-[clamp(18px,2.6vw,22px)]",
          )}
        >
          {e.titre}
        </h3>
        <div className="mt-2">
          <ExpandableText maxHeight={150}>
            <LoreText text={e.resume} />
          </ExpandableText>
        </div>

        {(e.characters.length > 0 || e.groupes.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {e.characters.map((c) => (
              <Link
                key={c.id}
                href={c.href}
                className="flex items-center gap-1.5 rounded-full border border-[#2a2d35] bg-[#16181d] px-2.5 py-0.5 text-[12px] text-[#d7d9e0] hover:border-[#4ade80]"
              >
                <i className="h-[7px] w-[7px] rounded-full bg-[#4ade80]" />
                {c.nom}
              </Link>
            ))}
            {e.groupes.map((g) => (
              <Link
                key={g.id}
                href={g.href}
                className="flex items-center gap-1.5 rounded-full border border-[#2a2d35] bg-[#16181d] px-2.5 py-0.5 text-[12px] text-[#d7d9e0] hover:border-[#9D93F5]"
              >
                <i className="h-[7px] w-[7px] rounded-[2px] bg-[#9D93F5]" />
                {g.nom}
              </Link>
            ))}
          </div>
        )}

        <ClipRow clips={e.clips} color={color} />

        {versionId && (
          <div className="mt-3 flex justify-end">
            <LoreProposeButton
              event={{
                id: e.id,
                versionId,
                titre: e.titre,
                resume: e.resume,
                clips: e.clips.map((c) => ({ url: c.url, titre: c.titre })),
                characters: e.characters.map((c) => ({ id: c.id, nom: c.nom })),
                groupes: e.groupes.map((g) => g.nom),
              }}
            />
          </div>
        )}
      </article>
    </li>
  );
}
