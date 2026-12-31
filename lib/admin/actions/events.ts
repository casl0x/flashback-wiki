"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import { EVENT_SITE_BADGES, isDecorKind } from "@/lib/site-event-kinds";
import { SITE_EVENTS_TAG } from "@/lib/site-events";
import { revalidateTag } from "next/cache";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type SiteEventInput = {
  name: string;
  decor: string;
  /** Dates ISO, calculées dans le navigateur (heure locale de l'admin). */
  startsAt: string;
  endsAt: string;
  earnUntil: string | null;
  bannerText: string;
  enabled: boolean;
  /** « site:<clé> » (badge du site), « custom:<id> » (badge personnalisé) ou "" (aucun). */
  reward: string;
};

type Data = {
  name: string;
  decor: string;
  startsAt: Date;
  endsAt: Date;
  earnUntil: Date | null;
  bannerText: string | null;
  enabled: boolean;
  rewardKey: string | null;
  rewardBadgeId: string | null;
};

async function validate(input: SiteEventInput): Promise<{ error: string } | { data: Data }> {
  const name = input.name.trim();
  if (!name) return { error: "Le nom de l'événement est requis." };
  if (name.length > 60) return { error: "Nom : 60 caractères maximum." };
  if (!isDecorKind(input.decor)) return { error: "Décoration inconnue." };

  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return { error: "Dates de début et de fin requises." };
  }
  if (endsAt <= startsAt) return { error: "La fin doit être après le début." };
  const earnUntil = input.earnUntil ? new Date(input.earnUntil) : null;
  if (earnUntil && (Number.isNaN(earnUntil.getTime()) || earnUntil <= startsAt || earnUntil > endsAt)) {
    return { error: "La fin pour gagner le badge doit être entre le début et la fin de l'événement." };
  }

  const bannerText = clean(input.bannerText);
  if (bannerText && bannerText.length > 220) return { error: "Bandeau : 220 caractères maximum." };

  let rewardKey: string | null = null;
  let rewardBadgeId: string | null = null;
  if (input.reward.startsWith("site:")) {
    rewardKey = input.reward.slice(5);
    if (!(EVENT_SITE_BADGES as readonly string[]).includes(rewardKey)) return { error: "Badge inconnu." };
  } else if (input.reward.startsWith("custom:")) {
    rewardBadgeId = input.reward.slice(7);
    const exists = await prisma.customBadge.findUnique({ where: { id: rewardBadgeId }, select: { id: true } });
    if (!exists) return { error: "Badge personnalisé introuvable." };
  } else if (input.reward) {
    return { error: "Récompense invalide." };
  }

  return {
    data: {
      name,
      decor: input.decor,
      startsAt,
      endsAt,
      earnUntil,
      bannerText,
      enabled: input.enabled,
      rewardKey,
      rewardBadgeId,
    },
  };
}

async function refresh() {
  revalidateTag(SITE_EVENTS_TAG, { expire: 0 });
  await refreshAll();
}

export async function saveSiteEvent(id: string | null, input: SiteEventInput): Promise<ActionResult> {
  try {
    await requireAdmin("evenements");
    const v = await validate(input);
    if ("error" in v) return { ok: false, error: v.error };
    if (id) await prisma.siteEvent.update({ where: { id }, data: v.data });
    else await prisma.siteEvent.create({ data: v.data });
    await refresh();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Active ou met en pause un événement (sa déco et son badge). */
export async function setSiteEventEnabled(id: string, enabled: boolean): Promise<ActionResult> {
  try {
    await requireAdmin("evenements");
    await prisma.siteEvent.update({ where: { id }, data: { enabled } });
    await refresh();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Supprime l'événement. Les badges déjà gagnés restent à leurs membres. */
export async function deleteSiteEvent(id: string): Promise<ActionResult> {
  try {
    await requireAdmin("evenements");
    await prisma.siteEvent.delete({ where: { id } });
    await refresh();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
