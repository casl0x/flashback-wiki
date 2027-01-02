"use client";

import { Poster, btn, pick } from "@/app/_composents/v3/ui";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { readable, textOn } from "@/lib/color";
import { loreStory, type LoreEventView, type LoreVersionView } from "@/lib/lore";
import { cn } from "@/lib/utils";
import { Play } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import ClipRow from "./ClipRow";
import LoreProposeButton from "./LoreProposeButton";
import LoreText from "./LoreText";
import { toEditTarget } from "./LoreTimeline";

/** Au-delà, le résumé passe sous la scène au lieu de tenir à côté du titre. */
const SHORT = 260;

/**
 * Page Lore : un événement à la fois sur un grand aplat de la couleur de sa version, la frise de la
 * version dessous. La version et l'événement vivent dans l'adresse (?v=V5&e=…) : chaque point de la
 * frise est un vrai lien, lisible par les moteurs de recherche.
 */
export default function LoreStage({
  versions,
  initialVersion,
  initialEvent,
}: {
  versions: LoreVersionView[];
  initialVersion?: string;
  initialEvent?: string;
}) {
  const start =
    versions.find((v) => initialEvent && v.events.some((e) => e.id === initialEvent)) ??
    versions.find((v) => v.id === initialVersion) ??
    versions.find((v) => v.enCours) ??
    versions.at(-1)!;
  const [vid, setVid] = useState(start.id);
  const [eid, setEid] = useState<string | null>(initialEvent ?? null);
  const railRef = useRef<HTMLOListElement>(null);
  const clipsRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLElement>(null);

  const version = versions.find((v) => v.id === vid) ?? start;
  const vIndex = versions.indexOf(version);
  const events = version.events;
  const index = Math.max(0, events.findIndex((e) => e.id === eid));
  const event: LoreEventView | undefined = events[index];
  const color = version.color;
  const ink = textOn(color);
  const light = ink !== "#FFFFFF";

  const href = (v: string, e?: string) => `/explorer/lore?v=${encodeURIComponent(v)}${e ? `&e=${e}` : ""}`;
  const open = useCallback((v: string, e?: string) => {
    setVid(v);
    setEid(e ?? null);
    window.history.replaceState(null, "", `/explorer/lore?v=${encodeURIComponent(v)}${e ? `&e=${e}` : ""}`);
  }, []);
  const onLink = (e: MouseEvent, v: string, id?: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    open(v, id);
  };

  // Suite : l'événement d'après, sinon le premier de la version suivante qui en a un.
  const nextVersion = versions.slice(vIndex + 1).find((v) => v.events.length > 0);
  const prevVersion = versions.slice(0, vIndex).reverse().find((v) => v.events.length > 0);
  const next = events[index + 1]
    ? { v: version.id, e: events[index + 1].id, label: "Événement suivant" }
    : nextVersion
      ? { v: nextVersion.id, e: nextVersion.events[0].id, label: `Passer à la ${nextVersion.id}` }
      : null;
  const prev = events[index - 1]
    ? { v: version.id, e: events[index - 1].id }
    : prevVersion
      ? { v: prevVersion.id, e: prevVersion.events.at(-1)!.id }
      : null;

  // Flèches du clavier (sauf dans un champ de saisie).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector('[role="dialog"]')) return;
      const to = e.key === "ArrowRight" ? next : e.key === "ArrowLeft" ? prev : null;
      if (to) open(to.v, to.e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, open]);

  // Garde le point choisi visible dans la frise, sans faire défiler la page.
  useEffect(() => {
    const rail = railRef.current;
    const dot = rail?.querySelector<HTMLElement>('[aria-current="step"]');
    if (rail && dot) rail.scrollTo({ left: dot.offsetLeft - rail.clientWidth / 3, behavior: "smooth" });
  }, [vid, index]);

  const portraits = event?.characters.filter((c) => c.imageUrl).slice(0, 2) ?? [];
  // Un événement textuel est raconté en entier sous la scène ; un résumé court tient à côté du titre.
  const story = event ? loreStory(event) : "";
  const isText = event?.kind === "TEXT";
  const short = !isText && story.length <= SHORT;
  const visual = portraits.length > 0 || !!version.imageUrl;

  return (
    <div className="flex flex-col gap-9">
      <nav aria-label="Version" className="-mb-3 flex flex-wrap gap-2 lg:-mt-20 lg:self-end">
        {versions.map((v) => {
          const on = v.id === version.id;
          return (
            <a
              key={v.id}
              href={href(v.id)}
              title={v.label}
              aria-current={on ? "page" : undefined}
              onClick={(e) => onLink(e, v.id)}
              className={cn(pick(false), "min-w-13 font-display text-[20px] font-normal")}
              style={on ? { background: v.color, color: textOn(v.color) } : { color: readable(v.color) }}
            >
              {v.id}
            </a>
          );
        })}
      </nav>

      {event && (
        <>
          <section
            aria-live="polite"
            className={cn("grid grid-cols-1 overflow-hidden rounded-md", visual && "lg:min-h-120 lg:grid-cols-2")}
            style={{ background: color, color: ink, "--c": ink } as React.CSSProperties}
          >
            <div className="flex min-w-0 flex-col items-start gap-4 p-5 sm:p-10">
              <span className="text-[17px] font-bold">
                {version.id}, événement {index + 1} sur {events.length}
              </span>
              <h2
                className={cn(
                  "display m-0 max-w-full wrap-break-word lg:mt-auto",
                  event.titre.length > 42 ? "text-[clamp(34px,4.6vw,60px)]" : "text-[clamp(42px,6.2vw,86px)]",
                )}
              >
                {event.titre}
              </h2>
              {short && story && (
                <div className="max-w-130 font-medium [&_a]:text-inherit sm:[&_p]:text-[19px]">
                  <LoreText text={story} />
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2.5 lg:mb-auto">
                {event.clips.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clipsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
                    className={cn(btn.ink, "cursor-pointer")}
                  >
                    <Play className="h-5 w-5 fill-current" aria-hidden />
                    {event.clips.length > 1 ? `Revoir les ${event.clips.length} clips` : "Revoir le clip"}
                  </button>
                )}
                {isText && story && (
                  <button
                    type="button"
                    onClick={() => storyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
                    className={cn(btn.ink, "cursor-pointer")}
                  >
                    Lire le récit
                  </button>
                )}
                {next && (
                  <a
                    href={href(next.v, next.e)}
                    onClick={(e) => onLink(e, next.v, next.e)}
                    className={cn(
                      "inline-flex min-h-12 items-center rounded-md border-2 px-5 text-[16px] font-bold no-underline",
                      light ? "border-ink hover:bg-ink hover:text-foreground" : "border-white hover:bg-white hover:text-ink",
                    )}
                  >
                    {next.label}
                  </a>
                )}
              </div>
            </div>
            {visual && (
              <div aria-hidden className="flex h-60 min-w-0 gap-2 sm:h-90 lg:h-auto lg:flex-col lg:py-4">
                {portraits.length > 0 ? (
                  portraits.map((c) => (
                    <div key={c.id} className="relative min-h-0 min-w-0 flex-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cloudinaryUrl(c.imageUrl!, "w_1000,h_900,c_limit,q_auto")}
                        alt=""
                        className="absolute inset-0 h-full w-full object-contain"
                      />
                    </div>
                  ))
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={cloudinaryUrl(version.imageUrl!, "w_1200,h_960,c_fill,q_auto")}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            )}
          </section>

          {events.length > 1 && (
            <ol ref={railRef} aria-label={`Frise de la ${version.id}`} className="relative m-0 flex list-none overflow-x-auto p-0 pb-3 pt-1">
              {events.map((e, i) => {
                const past = i < index;
                const on = i === index;
                return (
                  <li key={e.id} className="relative min-w-38 flex-1">
                    <span
                      aria-hidden
                      className="absolute left-0 right-0 top-[18px] h-1.5"
                      style={{ background: past ? color : "#3B2F4D" }}
                    />
                    <a
                      href={href(version.id, e.id)}
                      onClick={(ev) => onLink(ev, version.id, e.id)}
                      aria-current={on ? "step" : undefined}
                      className={cn(
                        "relative flex flex-col gap-2 pr-4 text-[15px] font-semibold leading-snug no-underline hover:text-white",
                        on ? "text-white" : "text-soft",
                      )}
                    >
                      <span className="flex h-10 items-center">
                        <span
                          aria-hidden
                          className={cn("rounded-full border-[5px]", e.major ? "h-9 w-9" : "h-6 w-6")}
                          style={{
                            borderColor: past || on ? color : "#7A6A93",
                            background: on ? "#FFFFFF" : past ? color : "#130D1A",
                          }}
                        />
                      </span>
                      {e.titre}
                    </a>
                  </li>
                );
              })}
            </ol>
          )}

          {!short && story && (
            <section ref={storyRef} className="max-w-[72ch] scroll-mt-24" style={{ "--c": readable(color) } as React.CSSProperties}>
              <h2 className="h2-v3 m-0 mb-4">{isText ? "Le récit" : "Ce qui s’est passé"}</h2>
              <LoreText text={story} />
            </section>
          )}

          {event.clips.length > 0 && (
            <section ref={clipsRef} className="flex flex-col gap-4">
              <h2 className="h2-v3 m-0">{event.clips.length > 1 ? "Les clips" : "Le clip"}</h2>
              <ClipRow key={event.id} clips={event.clips} color={color} />
            </section>
          )}
        </>
      )}

      <div className="grid grid-cols-1 gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {event && (event.characters.length > 0 || event.groupes.length > 0) && (
          <section className="flex flex-col gap-5">
            {event.characters.length > 0 && (
              <>
                <h2 className="h2-v3 m-0">Les persos de l’événement</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                  {event.characters.map((c) => (
                    <Poster
                      key={c.id}
                      href={c.href}
                      nom={c.nom}
                      sub="Voir la fiche"
                      imageUrl={c.imageUrl}
                      versions={[{ id: version.id, color }]}
                    />
                  ))}
                </div>
              </>
            )}
            {event.groupes.length > 0 && (
              <p className="m-0 flex flex-wrap items-center gap-2">
                <span className="mr-1 font-semibold">Groupes :</span>
                {event.groupes.map((g) => (
                  <Link key={g.id} href={g.href} className={pick(false)}>
                    {g.nom}
                  </Link>
                ))}
              </p>
            )}
            {/* Les propositions modifient le résumé : un événement textuel se corrige dans l'admin. */}
            {!isText && (
              <div>
                <LoreProposeButton event={toEditTarget(event, version.id)} />
              </div>
            )}
          </section>
        )}
        <section className="flex flex-col gap-5" style={{ "--c": readable(color) } as React.CSSProperties}>
          <h2 className="h2-v3 m-0">Il manque un moment ?</h2>
          <p className="m-0 text-[17px] leading-relaxed">
            Propose un événement marquant de la {version.id}, avec ses clips.
          </p>
          <div>
            <LoreProposeButton />
          </div>
        </section>
      </div>
    </div>
  );
}
