"use server";

import { invalidateWikiCacheNow } from "@/lib/actions";
import { diff, recordChange, snapCharacter } from "@/lib/admin/journal";
import { profilePseudoOf } from "@/lib/display-name";
import { requireAdmin } from "@/lib/admin/auth";
import { revalidatePath } from "next/cache";
import { assertNotClaimedByOther, claimIfFree } from "@/lib/admin/moderation";
import { applyAcceptedSuggestion } from "@/lib/admin/suggestions";
import { cleanupReplacedImage, deleteCloudinaryImage } from "@/lib/cloudinary-server";
import { syncDiscordRoles } from "@/lib/bot-sync";
import { prisma } from "@/lib/db";
import { notifyUser } from "@/lib/notifications";
import type { GroupePayload } from "@/lib/suggestion-kinds";
import type { JournalDetail } from "@/lib/admin/journal-kinds";
import { clean, failure, refreshAll, type ActionResult } from "./shared";

const label = (nom: string | null | undefined) =>
  nom ? ` pour « ${nom} »` : "";

/** Nom cité dans les notifications : le perso pour une fiche, le titre (« A ↔ B », musique, groupe) sinon. */
const titleOf = (s: { kind: string; nom: string | null; character: { nom: string } | null }) =>
  s.kind === "character" ? (s.character?.nom ?? s.nom) : s.nom;

/** Décision sur une proposition, avec le nom de la personne qui l'avait envoyée. */
async function recordReview(
  s: { kind: string; nom: string | null; clerkUserId: string | null; character: { nom: string } | null },
  verdict: "a accepté" | "a refusé",
  characterId: string | null,
  details: JournalDetail[],
) {
  const by = s.clerkUserId ? await profilePseudoOf(s.clerkUserId).catch(() => null) : null;
  await recordChange({
    section: "moderation",
    action: `${verdict} la proposition sur`,
    label: titleOf(s) ?? "un perso",
    href: characterId ? `/personnages/${characterId}` : null,
    details: [...(by ? [{ champ: "Proposé par", avant: null, apres: by }] : []), ...details],
  });
}

export async function acceptSuggestion(
  id: string,
  message?: string,
): Promise<ActionResult<{ characterId: string | null }>> {
  try {
    const userId = await requireAdmin("moderation");
    await assertNotClaimedByOther("propositions", id, userId);
    const s = await prisma.suggestion.update({
      where: { id, status: "pending" },
      data: {
        status: "accepted",
        reviewedAt: new Date(),
        moderatorMessage: clean(message),
      },
      include: { character: { select: { nom: true } } },
    });
    const before = await snapCharacter(s.characterId);
    let characterId: string | null;
    try {
      characterId = await applyAcceptedSuggestion(s);
    } catch (e) {
      // Rien n'a été appliqué : la proposition reste à traiter.
      await prisma.suggestion.update({
        where: { id },
        data: { status: "pending", reviewedAt: null, moderatorMessage: null },
      });
      throw e;
    }
    await recordReview(s, "a accepté", characterId, diff(before, await snapCharacter(characterId)));
    // Décision prise : la conversation n'a plus lieu d'être.
    await prisma.suggestionMessage.deleteMany({ where: { suggestionId: id } });
    if (s.clerkUserId) {
      await notifyUser(
        s.clerkUserId,
        "suggestion_accepted",
        `Ta proposition${label(titleOf(s))} a été acceptée !${clean(message) ? ` ${clean(message)}` : ""}`,
      );
    }
    await refreshAll();
    // La proposition vient d'être appliquée : les fiches concernées doivent l'afficher tout de suite
    // (la relation touche deux fiches, la musique une).
    await invalidateWikiCacheNow();
    const touched = [characterId, (s.payload as { aId?: string; bId?: string } | null)?.aId, (s.payload as { bId?: string } | null)?.bId];
    for (const id of new Set(touched.filter((x): x is string => !!x))) revalidatePath(`/personnages/${id}`);
    return { ok: true, data: { characterId } };
  } catch (e) {
    return failure(e);
  }
}

export async function rejectSuggestion(
  id: string,
  reason: string,
  message: string,
): Promise<ActionResult> {
  try {
    const userId = await requireAdmin("moderation");
    await assertNotClaimedByOther("propositions", id, userId);
    const s = await prisma.suggestion.update({
      where: { id, status: "pending" },
      data: {
        status: "rejected",
        reviewedAt: new Date(),
        rejectReason: clean(reason),
        moderatorMessage: clean(message),
      },
      include: { character: { select: { nom: true } } },
    });
    await prisma.suggestionMessage.deleteMany({ where: { suggestionId: id } });
    await recordReview(s, "a refusé", s.characterId, clean(reason) ? [{ champ: "Motif", avant: null, apres: clean(reason) }] : []);
    // Proposition refusée : l'image envoyée n'a plus d'utilité.
    if (s.imageUrl) {
      await deleteCloudinaryImage(s.imageUrl);
      await prisma.suggestion.update({ where: { id }, data: { imageUrl: null } });
    }
    // Photo d'équipe proposée pour un groupe : pareil, sauf si un groupe l'utilise déjà.
    if (s.kind === "groupe") {
      await cleanupReplacedImage((s.payload as GroupePayload | null)?.photoUrl, null);
    }
    if (s.clerkUserId) {
      await notifyUser(
        s.clerkUserId,
        "suggestion_rejected",
        `Ta proposition${label(titleOf(s))} a été refusée${clean(reason) ? ` (${clean(reason)})` : ""}.${clean(message) ? ` ${clean(message)}` : ""}`,
      );
    }
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Envoie une question à l'auteur sans changer le statut de la proposition. */
export async function askSuggestionDetails(
  id: string,
  message: string,
): Promise<ActionResult> {
  try {
    const userId = await requireAdmin("moderation");
    await assertNotClaimedByOther("propositions", id, userId);
    const text = clean(message);
    if (!text)
      return {
        ok: false,
        error: "Écris ta question dans le message à l’auteur.",
      };
    const s = await prisma.suggestion.findUniqueOrThrow({
      where: { id },
      include: { character: { select: { nom: true } } },
    });
    if (s.status !== "pending")
      return { ok: false, error: "Cette proposition a déjà été traitée." };
    if (!s.clerkUserId)
      return { ok: false, error: "Cette proposition n’a pas d’auteur connu." };
    await prisma.suggestionMessage.create({
      data: { suggestionId: id, fromAdmin: true, text },
    });
    // Poser une question revient à prendre la proposition : la discussion suit celui qui l'a prise.
    await claimIfFree("propositions", id, userId);
    await notifyUser(
      s.clerkUserId,
      "suggestion_question",
      `Question sur ta proposition${label(titleOf(s))} : ${text} (réponds dans le chat en bas à droite)`,
    );
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

export async function reviewCreation(
  id: string,
  decision: "approved" | "rejected",
  message?: string,
): Promise<ActionResult> {
  try {
    const userId = await requireAdmin("moderation_other");
    await assertNotClaimedByOther("creations", id, userId);
    const post = await prisma.creatorPost.findUniqueOrThrow({
      where: { id },
      include: {
        creatorRole: {
          include: { userProfile: { select: { clerkUserId: true } } },
        },
      },
    });
    if (decision === "approved") {
      await prisma.creatorPost.update({
        where: { id },
        data: { status: "approved" },
      });
    } else {
      // Une création refusée est retirée du wiki.
      await prisma.creatorPost.delete({ where: { id } });
      await notifyUser(
        post.creatorRole.userProfile.clerkUserId,
        "creator_post_rejected",
        `Ta publication a été retirée.${clean(message) ? ` ${clean(message)}` : ""}`,
      );
    }
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

export async function reviewReport(
  id: string,
  decision: "remove" | "ignore",
): Promise<ActionResult> {
  try {
    const userId = await requireAdmin("moderation_other");
    await assertNotClaimedByOther("signalements", id, userId);
    const report = await prisma.report.findUniqueOrThrow({ where: { id } });
    if (decision === "remove") {
      if (report.targetType === "POST") {
        await prisma.creatorPost
          .delete({ where: { id: report.targetId } })
          .catch(() => null);
      } else {
        await prisma.userProfile
          .update({
            where: { id: report.targetId },
            data: { profilePublic: false },
          })
          .catch(() => null);
      }
    }
    await prisma.report.update({ where: { id }, data: { status: "resolved" } });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

export async function reviewLinkRequest(
  id: string,
  decision: "accepted" | "rejected",
  message?: string,
): Promise<ActionResult> {
  try {
    const userId = await requireAdmin("moderation_other");
    await assertNotClaimedByOther("liens", id, userId);
    const req = await prisma.playerLinkRequest.findUniqueOrThrow({
      where: { id },
      include: { userProfile: true, player: { select: { pseudo: true } } },
    });

    // Comptes qui perdent le lien (fiche déjà liée à un autre compte) : à resynchroniser.
    const previousHolders =
      decision === "accepted"
        ? await prisma.userProfile.findMany({
            where: { playerId: req.playerId, NOT: { id: req.userProfileId } },
            select: { clerkUserId: true },
          })
        : [];

    if (decision === "accepted") {
      await prisma.$transaction([
        // Une fiche joueur ne peut être liée qu'à un seul compte.
        prisma.userProfile.updateMany({
          where: { playerId: req.playerId },
          data: { playerId: null },
        }),
        prisma.userProfile.update({
          where: { id: req.userProfileId },
          data: { playerId: req.playerId },
        }),
        prisma.playerLinkRequest.update({
          where: { id },
          data: { status: "accepted", reviewedAt: new Date() },
        }),
        prisma.playerLinkRequest.updateMany({
          where: { playerId: req.playerId, status: "pending", NOT: { id } },
          data: { status: "rejected", reviewedAt: new Date() },
        }),
      ]);
    } else {
      await prisma.playerLinkRequest.update({
        where: { id },
        data: { status: "rejected", reviewedAt: new Date() },
      });
    }

    if (decision === "accepted") {
      for (const holder of previousHolders) await syncDiscordRoles(holder.clerkUserId);
      await syncDiscordRoles(req.userProfile.clerkUserId);
    }

    await notifyUser(
      req.userProfile.clerkUserId,
      decision === "accepted" ? "player_link_accepted" : "player_link_rejected",
      decision === "accepted"
        ? `Ton compte est maintenant lié à la fiche joueur « ${req.player.pseudo} ».`
        : `Ta demande de lien avec « ${req.player.pseudo} » a été refusée.${clean(message) ? ` ${clean(message)}` : ""}`,
    );
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Ajoute une entrée « mise à jour du site » au journal public. */
export async function addSiteUpdate(
  label: string,
  detail: string,
): Promise<ActionResult> {
  try {
    await requireAdmin("users");
    const l = clean(label);
    if (!l) return { ok: false, error: "Le titre est requis." };
    await prisma.changelogEntry.create({
      data: { type: "site", label: l, detail: clean(detail) },
    });
    await refreshAll();
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}
