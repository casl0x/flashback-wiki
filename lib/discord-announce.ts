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
 * Rien n'est annoncé pour un profil privé.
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
      select: { pseudo: true, profilePublic: true },
    });
    // Profil privé : pas d'annonce.
    if (!profile || !profile.profilePublic) return;

    // Avatar et pseudo Discord relié (en texte : lisible même hors du serveur).
    let avatarUrl: string | undefined;
    let discordName: string | undefined;
    try {
      const user = await (await clerkClient()).users.getUser(clerkUserId);
      avatarUrl = user.imageUrl || undefined;
      discordName =
        user.externalAccounts
          .find((a) => a.provider === "discord" || a.provider === "oauth_discord")
          ?.username?.replace(/`/g, "") || undefined;
    } catch {
      // Clerk indisponible : on annonce quand même, sans avatar ni pseudo Discord.
    }

    const pseudo = profile.pseudo ?? "Un membre";
    const profileUrl = profile.pseudo ? `${SITE_URL}${profileHref(profile.pseudo)}` : undefined;
    const badge = BADGES_CONFIG.find((b) => b.key === ANNOUNCED_BADGE);
    const color = badge ? parseInt(badge.color.slice(1), 16) : 0x7f77dd;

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
            url: profileUrl,
            ...(discordName ? { description: `Discord : \`${discordName}\`` } : {}),
            color,
            ...(avatarUrl ? { thumbnail: { url: avatarUrl } } : {}),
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
