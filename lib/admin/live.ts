import "server-only";

import { prisma } from "@/lib/db";

const ms = (d: Date | null | undefined) => d?.getTime() ?? 0;

/**
 * Empreinte de l'état de la base vu par l'admin : elle change dès qu'un perso, un joueur,
 * une organisation, une proposition, une prise en charge… est créé, modifié ou supprimé.
 * Le client la compare à intervalle régulier et ne recharge la page que si elle a bougé :
 * une requête légère au lieu d'un rendu complet à chaque fois.
 */
export async function adminLiveStamp(): Promise<string> {
  const [
    characters,
    players,
    groupes,
    lore,
    profiles,
    changelog,
    suggestions,
    messages,
    posts,
    reports,
    links,
    claims,
    announcements,
    polls,
    versions,
  ] = await Promise.all([
    prisma.character.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.player.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.groupe.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.loreEvent.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.userProfile.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.changelogEntry.aggregate({ _max: { createdAt: true }, _count: true }),
    prisma.suggestion.groupBy({ by: ["status"], _count: true, _max: { createdAt: true } }),
    prisma.suggestionMessage.aggregate({ _max: { createdAt: true }, _count: true }),
    prisma.creatorPost.groupBy({ by: ["status"], _count: true, _max: { createdAt: true } }),
    prisma.report.groupBy({ by: ["status"], _count: true, _max: { createdAt: true } }),
    prisma.playerLinkRequest.groupBy({ by: ["status"], _count: true, _max: { createdAt: true } }),
    prisma.moderationClaim.aggregate({ _max: { createdAt: true }, _count: true }),
    prisma.announcement.aggregate({ _max: { createdAt: true }, _count: true }),
    prisma.poll.aggregate({ _max: { createdAt: true }, _count: true }),
    prisma.version.aggregate({ _max: { createdAt: true }, _count: true }),
  ]);

  const byStatus = (rows: { status: string; _count: number; _max: { createdAt: Date | null } }[]) =>
    rows
      .map((r) => `${r.status}:${r._count}:${ms(r._max.createdAt)}`)
      .sort()
      .join(",");

  return [
    `c${characters._count}:${ms(characters._max.updatedAt)}`,
    `p${players._count}:${ms(players._max.updatedAt)}`,
    `g${groupes._count}:${ms(groupes._max.updatedAt)}`,
    `l${lore._count}:${ms(lore._max.updatedAt)}`,
    `u${profiles._count}:${ms(profiles._max.updatedAt)}`,
    `h${changelog._count}:${ms(changelog._max.createdAt)}`,
    `s[${byStatus(suggestions)}]`,
    `m${messages._count}:${ms(messages._max.createdAt)}`,
    `cp[${byStatus(posts)}]`,
    `r[${byStatus(reports)}]`,
    `pl[${byStatus(links)}]`,
    `mc${claims._count}:${ms(claims._max.createdAt)}`,
    `a${announcements._count}:${ms(announcements._max.createdAt)}`,
    `po${polls._count}:${ms(polls._max.createdAt)}`,
    `v${versions._count}:${ms(versions._max.createdAt)}`,
  ].join("|");
}
