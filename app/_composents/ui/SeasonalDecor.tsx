"use client";

import type { ActiveSiteEvent, DecorKind } from "@/lib/site-event-kinds";
import { Ghost, Snowflake, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

// Décoration du site pendant un événement (admin → Événements & déco, servi par /api/site-event).
// Purement visuelle : elle ne capte aucun clic, et les animations s'arrêtent si l'utilisateur
// a réduit les animations. Chacun peut la couper ; le choix est gardé dans le navigateur.

const THEMES: Record<
  DecorKind,
  { icon: string; lights: string[]; wire: string; banner: string; border: string; text: string }
> = {
  noel: {
    icon: "🎄",
    lights: ["#F87171", "#FBBF24", "#34D399", "#60A5FA"],
    wire: "#2F4F3A",
    banner: "linear-gradient(90deg, #4A1414, #123A22)",
    border: "#3B4B3F",
    text: "#FDE68A",
  },
  halloween: {
    icon: "🎃",
    lights: ["#FB923C", "#A855F7", "#FACC15", "#84CC16"],
    wire: "#3B2A4A",
    banner: "linear-gradient(90deg, #431407, #2E1065)",
    border: "#5B3A1E",
    text: "#FDBA74",
  },
  none: {
    icon: "📣",
    lights: [],
    wire: "transparent",
    banner: "linear-gradient(90deg, #13213A, #1A1C2E)",
    border: "#2B3A55",
    text: "#CFE0FF",
  },
};

const offKey = (id: string) => `fb-decor-off:${id}`;
const bannerKey = (id: string) => `fb-decor-banner:${id}`;
const CHANGE_EVENT = "fb-decor-change";

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string, on: boolean) {
  try {
    if (on) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {}
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(CHANGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CHANGE_EVENT, cb);
  };
}

/** Pseudo-aléatoire déterministe : la déco garde la même forme d'un rendu à l'autre. */
function rand(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const FLAKES = Array.from({ length: 40 }, (_, i) => ({
  left: rand(i, 1) * 100,
  size: 2 + rand(i, 2) * 3,
  duration: 9 + rand(i, 3) * 10,
  delay: -rand(i, 4) * 18,
  drift: (rand(i, 5) - 0.5) * 60,
  opacity: 0.35 + rand(i, 6) * 0.45,
}));

const BATS = Array.from({ length: 7 }, (_, i) => ({
  top: 10 + rand(i, 7) * 70,
  size: 14 + rand(i, 8) * 12,
  duration: 18 + rand(i, 9) * 16,
  delay: -rand(i, 10) * 30,
  opacity: 0.35 + rand(i, 11) * 0.35,
}));

function Garland({ lights, wire }: { lights: string[]; wire: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none relative h-4 w-full overflow-hidden"
      style={{
        backgroundImage: `radial-gradient(ellipse 22px 9px at 20px -3px, transparent 8px, ${wire} 8.5px, ${wire} 9.5px, transparent 10px)`,
        backgroundSize: "40px 16px",
      }}
    >
      <div className="flex justify-around">
        {Array.from({ length: 48 }, (_, i) => (
          <span
            key={i}
            className="garland-light mt-1 h-2.5 w-1.5 flex-none rounded-full"
            style={{
              background: lights[i % lights.length],
              boxShadow: `0 0 8px ${lights[i % lights.length]}`,
              animationDelay: `${(i % 4) * 0.6}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function Snow() {
  return (
    <div aria-hidden className="snow pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="snow-flake absolute -top-2 rounded-full bg-white"
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

function Bats() {
  return (
    <div aria-hidden className="snow pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {BATS.map((b, i) => (
        <span
          key={i}
          className="bat-fly absolute -left-10"
          style={{
            top: `${b.top}%`,
            fontSize: b.size,
            opacity: b.opacity,
            animationDuration: `${b.duration}s`,
            animationDelay: `${b.delay}s`,
          }}
        >
          🦇
        </span>
      ))}
    </div>
  );
}

const noFlags = () => "";
const flagsOf = (id: string) => () => `${readFlag(offKey(id))}|${readFlag(bannerKey(id))}`;

export function SeasonalDecor() {
  const [event, setEvent] = useState<ActiveSiteEvent | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/site-event")
      .then((r) => (r.ok ? r.json() : { event: null }))
      .then((d: { event: ActiveSiteEvent | null }) => {
        if (!cancelled) setEvent(d.event);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Choix enregistrés dans le navigateur (déco coupée, bandeau masqué), relus à chaque changement.
  const flags = useSyncExternalStore(subscribe, event ? flagsOf(event.id) : noFlags, noFlags);
  if (!event) return null;
  const [offRaw, hiddenRaw] = flags.split("|");
  const off = offRaw === "true";
  const bannerHidden = hiddenRaw === "true";
  const theme = THEMES[event.decor];
  const hasDecor = event.decor !== "none";
  const showBanner = !!event.bannerText && !bannerHidden;

  const toggle = () => writeFlag(offKey(event.id), !off);
  const hideBanner = () => writeFlag(bannerKey(event.id), true);
  const ToggleIcon = event.decor === "halloween" ? Ghost : Snowflake;

  return (
    <>
      {hasDecor && !off && <Garland lights={theme.lights} wire={theme.wire} />}
      {event.decor === "noel" && !off && <Snow />}
      {event.decor === "halloween" && !off && <Bats />}
      {showBanner && (
        <div className="mx-auto mt-3 w-full max-w-295 px-4 sm:px-5">
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border px-3.5 py-2.5 text-[14px]"
            style={{ background: theme.banner, borderColor: theme.border, color: theme.text }}
          >
            <span aria-hidden>{theme.icon}</span>
            <p className="m-0 min-w-0 flex-1">
              {event.bannerText}{" "}
              {event.earnable && (
                <Link href="/classement" className="font-semibold text-white underline underline-offset-2">
                  Comment gagner des points
                </Link>
              )}
            </p>
            {hasDecor && (
              <button
                type="button"
                onClick={toggle}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-white/20 px-2.5 text-[13px] font-semibold text-white hover:bg-white/10"
              >
                <ToggleIcon className="h-3.5 w-3.5" />
                {off ? "Remettre la déco" : "Couper la déco"}
              </button>
            )}
            <button
              type="button"
              onClick={hideBanner}
              aria-label="Masquer le bandeau"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
      {/* Bandeau masqué ou absent : petit bouton pour couper ou remettre la déco. */}
      {hasDecor && !showBanner && (
        <button
          type="button"
          onClick={toggle}
          aria-label={off ? `Remettre la décoration ${event.name}` : `Couper la décoration ${event.name}`}
          title={off ? "Remettre la déco" : "Couper la déco"}
          className="fixed bottom-4 left-4 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#3A3E47] bg-[#15171B]/90 text-[#ECECEE] shadow-lg hover:border-[#6E7380]"
        >
          <ToggleIcon className={off ? "h-4 w-4 opacity-50" : "h-4 w-4"} />
        </button>
      )}
    </>
  );
}
