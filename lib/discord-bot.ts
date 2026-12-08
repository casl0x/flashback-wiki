import { createPublicKey, verify } from "node:crypto";

// Bot « tickets » Discord (optionnel) : les reports sont postés par le bot dans un
// salon Forum, avec des boutons « Prendre » / « Résolu » gérés par
// /api/discord/interactions. Sans variables d'environnement, le webhook est utilisé.

const API = "https://discord.com/api/v10";

// Préfixe DER d'une clé publique Ed25519 brute (32 octets).
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/** Vérifie la signature Ed25519 d'une requête d'interaction Discord. */
export function verifyDiscordSignature(
  rawBody: string,
  signatureHex: string,
  timestamp: string,
  publicKeyHex: string,
): boolean {
  try {
    const key = createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyHex, "hex")]),
      format: "der",
      type: "spki",
    });
    return verify(
      null,
      Buffer.from(timestamp + rawBody),
      key,
      Buffer.from(signatureHex, "hex"),
    );
  } catch {
    return false;
  }
}

export const TICKET_BUTTONS = {
  open: [
    {
      type: 1,
      components: [
        { type: 2, style: 1, label: "Prendre", emoji: { name: "✋" }, custom_id: "ticket:claim" },
        { type: 2, style: 3, label: "Résolu", emoji: { name: "✅" }, custom_id: "ticket:resolve" },
      ],
    },
  ],
  claimed: [
    {
      type: 1,
      components: [
        { type: 2, style: 3, label: "Résolu", emoji: { name: "✅" }, custom_id: "ticket:resolve" },
      ],
    },
  ],
  none: [],
};

function botHeaders(token: string) {
  return { "Content-Type": "application/json", Authorization: `Bot ${token}` };
}

/** Crée un post de forum (ticket) avec ses boutons. Renvoie true si Discord a accepté. */
export async function createTicketPost(
  token: string,
  forumChannelId: string,
  name: string,
  embed: Record<string, unknown>,
): Promise<boolean> {
  const res = await fetch(`${API}/channels/${encodeURIComponent(forumChannelId)}/threads`, {
    method: "POST",
    headers: botHeaders(token),
    body: JSON.stringify({
      name,
      auto_archive_duration: 10080,
      message: {
        embeds: [embed],
        components: TICKET_BUTTONS.open,
        allowed_mentions: { parse: [] },
      },
    }),
  }).catch(() => null);
  return !!res && res.ok;
}

/** Archive un fil (ticket résolu). */
export async function archiveThread(token: string, threadId: string): Promise<void> {
  await fetch(`${API}/channels/${encodeURIComponent(threadId)}`, {
    method: "PATCH",
    headers: botHeaders(token),
    body: JSON.stringify({ archived: true }),
  }).catch(() => null);
}
