"use client";

import { activeSeason, isEarnable, SEASONS, type Season } from "@/lib/seasons";
import { Snowflake, X } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

// Décoration du site pendant une période de l'année (voir lib/seasons.ts).
// Purement visuelle : elle ne capte aucun clic, et la neige s'arrête si l'utilisateur
// a réduit les animations. Chacun peut la couper ; le choix est gardé dans le navigateur.

const LIGHTS = ["#F87171", "#FBBF24", "#34D399", "#60A5FA"];

const offKey = (s: Season) => `fb-decor-off:${s.badge}`;
const bannerKey = (s: Season) => `fb-decor-banner:${s.badge}`;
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

/**
 * État lu dans le navigateur seulement (date du jour, choix enregistrés) ; rien au rendu serveur.
 * Renvoie une chaîne stable : « badge|earnable|off|bannerHidden ».
 */
function clientSnapshot(): string {
  const now = new Date();
  const s = activeSeason(now);
  if (!s) return "";
  return [s.badge, isEarnable(s, now), readFlag(offKey(s)), readFlag(bannerKey(s))].join("|");
}

/** Pseudo-aléatoire déterministe : la neige garde la même forme d'un rendu à l'autre. */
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

function Garland() {
  return (
    <div
      aria-hidden
      className="pointer-events-none relative h-4 w-full overflow-hidden"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 22px 9px at 20px -3px, transparent 8px, #2F4F3A 8.5px, #2F4F3A 9.5px, transparent 10px)",
        backgroundSize: "40px 16px",
      }}
    >
      <div className="flex justify-around">
        {Array.from({ length: 48 }, (_, i) => (
          <span
            key={i}
            className="garland-light mt-1 h-2.5 w-1.5 flex-none rounded-full"
            style={{
              background: LIGHTS[i % LIGHTS.length],
              boxShadow: `0 0 8px ${LIGHTS[i % LIGHTS.length]}`,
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

export function SeasonalDecor() {
  const snap = useSyncExternalStore(subscribe, clientSnapshot, () => "");
  const [badge, earnableRaw, offRaw, hiddenRaw] = snap.split("|");
  const season = SEASONS.find((x) => x.badge === badge) ?? null;
  if (!season || season.decor !== "noel") return null;
  const earnable = earnableRaw === "true";
  const off = offRaw === "true";
  const bannerHidden = hiddenRaw === "true";

  const toggle = () => writeFlag(offKey(season), !off);
  const hideBanner = () => writeFlag(bannerKey(season), true);

  return (
    <>
      {!off && <Garland />}
      {!off && <Snow />}
      {earnable && !bannerHidden && (
        <div className="mx-auto mt-3 w-full max-w-295 px-4 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-[#3B4B3F] bg-[linear-gradient(90deg,#4A1414,#123A22)] px-3.5 py-2.5 text-[14px] text-[#FDE68A]">
            <span aria-hidden>🎄</span>
            <p className="m-0 min-w-0 flex-1">
              {season.bannerText}{" "}
              <Link href="/classement" className="font-semibold text-white underline underline-offset-2">
                Comment gagner des points
              </Link>
            </p>
            <button
              type="button"
              onClick={toggle}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-white/20 px-2.5 text-[13px] font-semibold text-white hover:bg-white/10"
            >
              <Snowflake className="h-3.5 w-3.5" />
              {off ? "Remettre la déco" : "Couper la déco"}
            </button>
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
      {/* Bandeau masqué : petit bouton pour couper ou remettre la déco. */}
      {(bannerHidden || !earnable) && (
        <button
          type="button"
          onClick={toggle}
          aria-label={off ? "Remettre la décoration de Noël" : "Couper la décoration de Noël"}
          title={off ? "Remettre la déco" : "Couper la déco"}
          className="fixed bottom-4 left-4 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#3A3E47] bg-[#15171B]/90 text-[#ECECEE] shadow-lg hover:border-[#6E7380]"
        >
          <Snowflake className={off ? "h-4 w-4 opacity-50" : "h-4 w-4"} />
        </button>
      )}
    </>
  );
}
