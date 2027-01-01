"use server";

import { handleFavoriteTargetDeleted, notifyFavoriteUpdated } from "@/lib/favorites";
import { cleanupReplacedImage } from "@/lib/cloudinary-server";
import { requireAdmin } from "@/lib/admin/auth";
import { syncDiscordRoles } from "@/lib/bot-sync";
import { recordChange, recordSave, snapPlayer } from "@/lib/admin/journal";
import { logChange } from "@/lib/changelog";
import { prisma } from "@/lib/db";
import { getKickAvatar } from "@/lib/kick";
import { getTwitchAvatar } from "@/lib/twitch";
import { detectStreamPlatform, extractStreamUsername } from "@/lib/utils";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

export type PlayerInput = {
  pseudo: string;
  badges: string[];
  chaines: string[];
  reseaux: Record<string, string>;
  imageUrl: string | null;
};

export async function savePlayer(id: string | null, input: PlayerInput): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAdmin("players");
    const pseudo = input.pseudo.trim();
    if (!pseudo) return { ok: false, error: "Le pseudo est requis." };
    const reseaux = Object.fromEntries(
      Object.entries(input.reseaux)
        .map(([k, v]) => [k, v.trim()] as const)
        .filter(([, v]) => v),
    );
    const badges = [...new Set(input.badges)];
    const chaines = input.chaines.map((c) => c.trim()).filter(Boolean);
    const data = {
      pseudo,
      badges,
      reseaux,
      chaines,
      imageUrl: clean(input.imageUrl),
      // Ancien champ : gardé synchronisé avec le badge « streamer ».
      stream: badges.includes("streamer"),
    };
    const before = await snapPlayer(id);
    const previousImage = id
      ? (await prisma.player.findUnique({ where: { id }, select: { imageUrl: true } }))?.imageUrl
      : null;
    const p = id
      ? await prisma.player.update({ where: { id }, data })
      : await prisma.player.create({ data });
    await cleanupReplacedImage(previousImage, data.imageUrl);
    if (id) await notifyFavoriteUpdated("PLAYER", id, p.pseudo);
    await logChange(id ? "edit_player" : "add_player", p.pseudo);
    await recordSave({
      section: "players",
      label: p.pseudo,
      href: `/joueurs/${p.id}`,
      before,
      after: await snapPlayer(p.id),
      noun: "la fiche de",
    });
    await refreshAll();
    return { ok: true, data: { id: p.id } };
  } catch (e) {
    return failure(e);
  }
}

/** Avatar Twitch d'un lien de chaîne, pour le bouton « Utiliser cette pp » de l'admin. */
export async function fetchTwitchAvatar(channelUrl: string): Promise<ActionResult<{ avatarUrl: string }>> {
  try {
    await requireAdmin("players");
    if (detectStreamPlatform(channelUrl) !== "twitch") {
      return { ok: false, error: "Ce n'est pas un lien Twitch." };
    }
    const login = extractStreamUsername(channelUrl);
    if (!login) return { ok: false, error: "Pseudo Twitch introuvable dans le lien." };
    const avatarUrl = await getTwitchAvatar(login);
    if (!avatarUrl) return { ok: false, error: "Avatar introuvable sur Twitch." };
    return { ok: true, data: { avatarUrl } };
  } catch (e) {
    return failure(e);
  }
}

/** Avatar Kick d'un lien de chaîne, pour le bouton « Utiliser cette pp » de l'admin. */
export async function fetchKickAvatar(channelUrl: string): Promise<ActionResult<{ avatarUrl: string }>> {
  try {
    await requireAdmin();
    if (detectStreamPlatform(channelUrl) !== "kick") {
      return { ok: false, error: "Ce n'est pas un lien Kick." };
    }
    const slug = extractStreamUsername(channelUrl);
    if (!slug) return { ok: false, error: "Pseudo Kick introuvable dans le lien." };
    const avatarUrl = await getKickAvatar(slug);
    if (!avatarUrl) return { ok: false, error: "Avatar introuvable sur Kick." };
    return { ok: true, data: { avatarUrl } };
  } catch (e) {
    return failure(e);
  }
}

export async function deletePlayer(id: string): Promise<ActionResult> {
  try {
    await requireAdmin("players");
    // Comptes liés à cette fiche : à resynchroniser une fois le lien perdu.
    const linked = await prisma.userProfile.findMany({ where: { playerId: id }, select: { clerkUserId: true } });
    const before = await snapPlayer(id);
    // Les persos du joueur restent, sans joueur (onDelete: SetNull).
    const p = await prisma.player.delete({ where: { id }, select: { imageUrl: true, pseudo: true } });
    await cleanupReplacedImage(p.imageUrl, null);
    await handleFavoriteTargetDeleted("PLAYER", id, p.pseudo);
    await logChange("delete_player", p.pseudo);
    await recordSave({ section: "players", label: p.pseudo, before, after: null, noun: "la fiche de" });
    for (const u of linked) await syncDiscordRoles(u.clerkUserId);
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

export async function unlinkPlayerAccount(playerId: string): Promise<ActionResult> {
  try {
    await requireAdmin("players");
    const linked = await prisma.userProfile.findMany({ where: { playerId }, select: { clerkUserId: true } });
    await prisma.userProfile.updateMany({ where: { playerId }, data: { playerId: null } });
    const p = await prisma.player.findUnique({ where: { id: playerId }, select: { pseudo: true } });
    await recordChange({ section: "players", action: "a délié le compte de", label: p?.pseudo ?? "", href: `/joueurs/${playerId}` });
    for (const u of linked) await syncDiscordRoles(u.clerkUserId);
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
