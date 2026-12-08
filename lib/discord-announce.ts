import "server-only";

import { BADGES_CONFIG } from "@/app/_composents/user/badges";
import { prisma } from "@/lib/db";
import { SITE_URL } from "@/lib/site";
import { profileHref } from "@/lib/utils";
import { clerkClient } from "@clerk/nextjs/server";

/**
 * Badge qui fait d'un membre un « nouveau contributeur » : quand il le débloque,
 * un message est posté dans le salon Discord #nouveaux-contributeurs.
 * Surchargeable via DISCORD_NEW_CONTRIBUTOR_BADGE (ex. « first-step » pour
 * annoncer dès la première contribution acceptée).
 */
const ANNOUNCED_BADGE = process.env.DISCORD_NEW_CONTRIBUTOR_BADGE || "contributor";

/**
 * Annonce sur Discord les membres qui viennent de débloquer le badge contributeur.
 * Webhook : DISCORD_WEBHOOK_NEW_CONTRIBUTOR. Sans cette variable, ne fait rien.
 * Ne lève jamais d'erreur : une panne de Discord ne doit pas bloquer le site.
 */
export async function announceNewContributor(
  clerkUserId: string,
  earnedBadges: string[],
): Promise<void> {
  const url = process.env.DISCORD_WEBHOOK_NEW_CONTRIBUTOR;
  if (!url || !earnedBadges.includes(ANNOUNCED_BADGE)) return;

  try {
    const profile = await prisma.userProfile.findUnique({
      where: { clerkUserId },
      select: { pseudo: true, totalPoints: true, acceptedCount: true },
    });

    // Avatar et compte Discord relié (pour une mention cliquable, sans ping).
    let avatarUrl: string | undefined;
    let discordId: string | undefined;
    try {
      const user = await (await clerkClient()).users.getUser(clerkUserId);
      avatarUrl = user.imageUrl || undefined;
      discordId = user.externalAccounts.find(
        (a) => a.provider === "discord" || a.provider === "oauth_discord",
      )?.providerUserId;
    } catch {
      // Clerk indisponible : on annonce quand même, sans avatar ni mention.
    }

    const pseudo = profile?.pseudo ?? "Un membre";
    const profileUrl = profile?.pseudo ? `${SITE_URL}${profileHref(profile.pseudo)}` : undefined;
    const badge = BADGES_CONFIG.find((b) => b.key === ANNOUNCED_BADGE);
    const color = badge ? parseInt(badge.color.slice(1), 16) : 0x7f77dd;

    const fields = [
      ...(discordId ? [{ name: "Discord", value: `<@${discordId}>`, inline: true }] : []),
      ...(profile ? [{ name: "Points", value: String(profile.totalPoints), inline: true }] : []),
      ...(profile
        ? [{ name: "Propositions acceptées", value: String(profile.acceptedCount), inline: true }]
        : []),
    ];

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "🆕 Nouveau contributeur",
        // Aucune mention (@everyone, @role, @user) ne doit pinguer qui que ce soit.
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: `🎉 ${pseudo} est un nouveau contributeur !`,
            description: badge
              ? `Badge débloqué : ${badge.icon} **${badge.label}** (${badge.description})`
              : undefined,
            url: profileUrl,
            color,
            ...(avatarUrl ? { thumbnail: { url: avatarUrl } } : {}),
            fields,
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("[discord-announce] échec", res.status, await res.text());
  } catch (err) {
    console.error("[discord-announce] erreur", err);
  }
}
