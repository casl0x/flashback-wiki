"use client";

import { useToast } from "@/app/_composents/toast/ToastProvider";
import { BADGES_CONFIG } from "@/app/_composents/user/badges";
import { FramedAvatar } from "@/app/_composents/user/FramedAvatar";
import {
  AVATAR_FRAMES,
  CARD_STYLES,
  cardLook,
  cardStyleUnlocked,
  featuredOf,
  MAX_FEATURED_BADGES,
  PROFILE_TITLES,
  titleColor,
  type AvatarFrame,
} from "@/lib/cosmetics";
import { cn } from "@/lib/utils";
import { Check, Lock, User } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { updateCosmetics } from "./actions";

type Props = {
  pseudo: string;
  avatarUrl: string | null;
  bannerColor: string | null;
  cardStyle: string | null;
  badges: string[];
  avatarFrame: string | null;
  profileTitle: string | null;
  featuredBadges: string[];
  onSaved: () => void;
};

const subTitle = "m-0 text-[13px] font-semibold uppercase tracking-wide text-[#A3A8B3]";

function Preview({ url, frame }: { url: string | null; frame: AvatarFrame | null }) {
  const size = frame ? 40 : 50;
  return (
    <FramedAvatar frame={frame} ring={3} gap="#111215">
      <span
        className="flex flex-none items-center justify-center overflow-hidden rounded-full bg-[#22252B]"
        style={{ width: size, height: size }}
      >
        {url ? (
          <Image src={url} width={size} height={size} alt="" unoptimized className="h-full w-full object-cover" />
        ) : (
          <User className="h-1/2 w-1/2 text-[#9AA0AA]" />
        )}
      </span>
    </FramedAvatar>
  );
}

/** Cadre photo, titre et badges en vitrine : choisis parmi ce que le membre a débloqué. */
export function CosmeticsSettings(props: Props) {
  const { badges, onSaved } = props;
  const [frame, setFrame] = useState(props.avatarFrame);
  const [title, setTitle] = useState(props.profileTitle);
  const [featured, setFeatured] = useState(() => featuredOf(props.featuredBadges, badges));
  const [card, setCard] = useState(props.cardStyle);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  async function save(
    patch: Parameters<typeof updateCosmetics>[0],
    rollback: () => void,
  ) {
    setSaving(true);
    try {
      await updateCosmetics(patch);
      onSaved();
    } catch (err) {
      rollback();
      toast({
        tone: "error",
        title: "Enregistrement impossible",
        text: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  }

  function pickFrame(next: string | null) {
    const prev = frame;
    setFrame(next);
    save({ avatarFrame: next }, () => setFrame(prev));
  }

  function pickTitle(next: string | null) {
    const prev = title;
    setTitle(next);
    save({ profileTitle: next }, () => setTitle(prev));
  }

  function pickCard(next: string | null) {
    const prev = card;
    setCard(next);
    save({ cardStyle: next }, () => setCard(prev));
  }

  function toggleBadge(key: string) {
    const prev = featured;
    const next = prev.includes(key)
      ? prev.filter((k) => k !== key)
      : prev.length < MAX_FEATURED_BADGES
        ? [...prev, key]
        : prev;
    if (next === prev) return;
    setFeatured(next);
    save({ featuredBadges: next }, () => setFeatured(prev));
  }

  const ownedBadges = BADGES_CONFIG.filter((b) => badges.includes(b.key));
  const optionCls =
    "flex w-26 flex-col items-center gap-1.5 rounded-[10px] border px-1.5 py-2.5 text-center text-[12px] font-semibold disabled:cursor-not-allowed";
  const chipCls =
    "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold disabled:cursor-not-allowed";

  return (
    <div
      className={cn(
        "flex flex-col gap-5 rounded-xl border border-[#23262D] bg-[#15171B] p-5",
        saving && "opacity-90",
      )}
    >
      <div className="flex flex-col gap-0.5">
        <span className="text-[14px] font-semibold text-[#ECECEE]">Cosmétiques</span>
        <span className="text-[13px] text-[#9AA0AA]">
          Débloqués avec tes points, tes créations et les événements. Visibles sur ton profil et
          dans le classement.
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        <p className={subTitle}>Cadre photo</p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => pickFrame(null)}
            disabled={saving}
            aria-pressed={!frame}
            className={cn(
              optionCls,
              !frame ? "border-[#ECECEE] bg-[#1C1E23] text-[#ECECEE]" : "border-[#23262D] bg-[#111215] text-[#C4C7CF]",
            )}
          >
            <Preview url={props.avatarUrl} frame={null} />
            Aucun
          </button>
          {AVATAR_FRAMES.map((f) => {
            const unlocked = badges.includes(f.requires);
            const active = frame === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => pickFrame(f.key)}
                disabled={saving || !unlocked}
                aria-pressed={active}
                title={unlocked ? undefined : `À débloquer : ${f.unlockHint}`}
                className={cn(
                  optionCls,
                  active
                    ? "border-[#F6C453] bg-[#1C170B] text-[#ECECEE]"
                    : "border-[#23262D] bg-[#111215] text-[#C4C7CF]",
                  !unlocked && "opacity-45",
                )}
              >
                <Preview url={props.avatarUrl} frame={f} />
                <span className="flex items-center gap-1">
                  {!unlocked && <Lock className="h-3 w-3" aria-label="Verrouillé" />}
                  {f.label}
                </span>
                <span className="text-[11px] font-medium text-[#9AA0AA]">{f.unlockHint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <p className={subTitle}>Fond de carte du classement</p>
        <p className="m-0 text-[13px] text-[#9AA0AA]">
          Sans choix, la carte se colore toute seule aux paliers Expert et Légende.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[null, ...CARD_STYLES].map((c) => {
            const unlocked = !c || cardStyleUnlocked(c, badges);
            const active = (c?.key ?? null) === card;
            // Aperçu tel qu'il serait une fois débloqué ; « Par défaut » montre la teinte automatique.
            const look = cardLook(
              c?.key ?? null,
              c?.requires ? [...badges, c.requires] : badges,
              props.bannerColor,
            );
            return (
              <button
                key={c?.key ?? "aucun"}
                type="button"
                onClick={() => pickCard(c?.key ?? null)}
                disabled={saving || !unlocked}
                aria-pressed={active}
                title={unlocked || !c ? undefined : `À débloquer : ${c.unlockHint}`}
                className={cn(
                  "group relative flex min-h-14 items-center gap-3 overflow-hidden rounded-xl border bg-[#15171B] px-3 text-left disabled:cursor-not-allowed",
                  active ? "ring-2 ring-[#ECECEE] ring-offset-2 ring-offset-[#15171B]" : "",
                  !unlocked && "opacity-45",
                )}
                style={{
                  borderColor: look?.border ?? "#23262D",
                  background: look?.background,
                }}
              >
                {look?.shine && <span aria-hidden className="card-shine pointer-events-none absolute inset-0" />}
                <Preview url={props.avatarUrl} frame={null} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14px] font-semibold text-[#ECECEE]">{props.pseudo}</span>
                  <span
                    className="flex items-center gap-1 text-[12px] font-semibold"
                    style={{ color: look?.accent ?? "#9AA0AA" }}
                  >
                    {!unlocked && <Lock className="h-3 w-3" aria-label="Verrouillé" />}
                    {c?.label ?? "Par défaut"}
                    {c && !unlocked && <span className="font-medium text-[#9AA0AA]">· {c.unlockHint}</span>}
                  </span>
                </span>
                {active && <Check className="h-4 w-4 flex-none text-[#ECECEE]" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <p className={subTitle}>Titre</p>
        <p className="m-0 text-[13px] text-[#9AA0AA]">Affiché sous ton pseudo et dans le classement.</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => pickTitle(null)}
            disabled={saving}
            aria-pressed={!title}
            className={cn(
              chipCls,
              !title ? "border-[#ECECEE] text-[#ECECEE]" : "border-[#3A3E47] text-[#C4C7CF]",
            )}
          >
            Aucun
          </button>
          {PROFILE_TITLES.map((t) => {
            const unlocked = badges.includes(t.requires);
            const active = title === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => pickTitle(t.key)}
                disabled={saving || !unlocked}
                aria-pressed={active}
                title={unlocked ? undefined : `À débloquer : ${t.unlockHint}`}
                className={cn(
                  chipCls,
                  active ? "bg-[#1C170B]" : "border-[#3A3E47] text-[#C4C7CF]",
                  !unlocked && "opacity-45",
                )}
                style={active ? { borderColor: titleColor(badges), color: titleColor(badges) } : undefined}
              >
                {!unlocked && <Lock className="h-3 w-3" aria-label="Verrouillé" />}
                {t.label}
                {!unlocked && <span className="font-medium text-[#9AA0AA]">· {t.unlockHint}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <p className={subTitle}>
          Badges en vitrine ({featured.length}/{MAX_FEATURED_BADGES})
        </p>
        <p className="m-0 text-[13px] text-[#9AA0AA]">
          Choisis jusqu&apos;à {MAX_FEATURED_BADGES} badges à montrer en premier. Sans choix, le site
          montre ton badge le plus haut.
        </p>
        {ownedBadges.length === 0 ? (
          <p className="m-0 text-[13px] text-[#9AA0AA]">
            Tu n&apos;as pas encore de badge : ta première proposition validée t&apos;en rapporte un.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {ownedBadges.map((b) => {
              const active = featured.includes(b.key);
              const full = !active && featured.length >= MAX_FEATURED_BADGES;
              return (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => toggleBadge(b.key)}
                  disabled={saving || full}
                  aria-pressed={active}
                  className={cn(chipCls, !active && "border-[#3A3E47] text-[#C4C7CF]", full && "opacity-45")}
                  style={active ? { borderColor: b.color, color: b.color, background: b.bg } : undefined}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  <span>{b.icon}</span>
                  {b.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
