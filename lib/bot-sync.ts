import "server-only";

import { prisma } from "@/lib/db";
import { clerkClient } from "@clerk/nextjs/server";

/**
 * Badge virtuel envoyé au bot quand le compte est lié à une fiche joueur
 * (lien validé par un admin). Utilisable dans les règles : condition « Badge »
 * = joueur-lie. Il n'est pas stocké dans UserProfile.badges.
 */
export const LINKED_PLAYER_BADGE = "joueur-lie";

/**
 * Synchronise les rôles Discord d'un membre avec le bot (byCasloxGuard).
 *
 * Envoie l'état COMPLET du membre (rôle dans l'organisation admin + badges) ;
 * le bot applique les règles définies dans son dashboard (/admin/bot de bycaslox),
 * ajoute les rôles mérités et retire ceux qui ne le sont plus.
 *
 * Ne lève jamais d'erreur : une panne du bot ne doit pas bloquer le site.
 * Sans BOT_API_URL / BOT_SITE_KEY, ne fait rien (utile en local).
 */
export type DiscordSyncResult = "sent" | "no-discord" | "disabled" | "error";

export async function syncDiscordRoles(
  clerkUserId: string,
  options: { joinGuild?: boolean } = {},
): Promise<DiscordSyncResult> {
  const botUrl = process.env.BOT_API_URL;
  const siteKey = process.env.BOT_SITE_KEY;
  if (!botUrl || !siteKey) return "disabled";

  try {
    const client = await clerkClient();
    const user = await client.users.getUser(clerkUserId);

    const discord = user.externalAccounts.find(
      (a) => a.provider === "discord" || a.provider === "oauth_discord",
    );
    // Pas de compte Discord relié : rien à synchroniser.
    if (!discord?.providerUserId) return "no-discord";

    const adminOrgId = process.env.NEXT_PUBLIC_CLERK_ADMIN_ORG_ID;
    let role: string | null = null;
    if (adminOrgId) {
      const memberships = await client.users.getOrganizationMembershipList({
        userId: clerkUserId,
      });
      role =
        memberships.data.find((m) => m.organization.id === adminOrgId)?.role ??
        null;
    }

    const profile = await prisma.userProfile.findUnique({
      where: { clerkUserId },
      select: { badges: true, playerId: true },
    });

    // Le jeton Discord ne sert qu'à ajouter le membre au serveur (inscription).
    let accessToken: string | undefined;
    if (options.joinGuild) {
      const tokens = await client.users.getUserOauthAccessToken(
        clerkUserId,
        "discord",
      );
      accessToken = tokens.data[0]?.token;
    }

    // Tolère une URL saisie sans schéma (« monbot.up.railway.app ») ou avec « / » final.
    const base = /^https?:\/\//.test(botUrl) ? botUrl : `https://${botUrl}`;
    const res = await fetch(`${base.replace(/\/$/, "")}/sync-user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-site-key": siteKey,
      },
      body: JSON.stringify({
        siteUserId: clerkUserId,
        discordUserId: discord.providerUserId,
        role,
        badges: [
          ...(profile?.badges ?? []),
          ...(profile?.playerId ? [LINKED_PLAYER_BADGE] : []),
        ],
        ...(accessToken ? { accessToken } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      console.error("[bot-sync] échec", res.status, await res.text());
      return "error";
    }
    return "sent";
  } catch (err) {
    console.error("[bot-sync] erreur", err);
    return "error";
  }
}
