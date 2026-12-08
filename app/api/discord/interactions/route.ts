import { archiveThread, TICKET_BUTTONS, verifyDiscordSignature } from "@/lib/discord-bot";
import { after, NextResponse } from "next/server";

// Point d'entrée des interactions Discord (boutons des tickets de report).
// À renseigner dans le portail développeur : « Interactions Endpoint URL ».

type Embed = Record<string, unknown> & { title?: string };
type Interaction = {
  type: number;
  channel_id?: string;
  data?: { custom_id?: string };
  member?: { user?: { username?: string; global_name?: string | null } };
  user?: { username?: string; global_name?: string | null };
  message?: { embeds?: Embed[] };
};

const COLOR_CLAIMED = 0xe4b44a;
const COLOR_RESOLVED = 0x6e7380;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request) {
  const publicKey = process.env.DISCORD_APP_PUBLIC_KEY;
  const raw = await req.text();
  const signature = req.headers.get("x-signature-ed25519");
  const timestamp = req.headers.get("x-signature-timestamp");
  if (!publicKey || !signature || !timestamp || !verifyDiscordSignature(raw, signature, timestamp, publicKey)) {
    return new NextResponse("invalid request signature", { status: 401 });
  }

  const i = JSON.parse(raw) as Interaction;

  // PING : Discord vérifie l'URL lors de l'enregistrement de l'endpoint.
  if (i.type === 1) return NextResponse.json({ type: 1 });

  // Clic sur un bouton.
  if (i.type === 3) {
    const action = i.data?.custom_id;
    const embed = i.message?.embeds?.[0];
    const u = i.member?.user ?? i.user;
    const who = u?.global_name ?? u?.username ?? "quelqu'un";
    if (!embed || (action !== "ticket:claim" && action !== "ticket:resolve")) {
      return NextResponse.json({ type: 6 }); // accusé de réception, rien à modifier
    }

    if (action === "ticket:claim") {
      return NextResponse.json({
        type: 7, // UPDATE_MESSAGE
        data: {
          embeds: [{ ...embed, color: COLOR_CLAIMED, footer: { text: `✋ Pris en charge par ${who}` } }],
          components: TICKET_BUTTONS.claimed,
          allowed_mentions: { parse: [] },
        },
      });
    }

    // Résolu : on met à jour le message, puis on archive le fil juste après.
    const token = process.env.DISCORD_BOT_TOKEN;
    if (token && i.channel_id) {
      const threadId = i.channel_id;
      after(async () => {
        await sleep(1500);
        await archiveThread(token, threadId);
      });
    }
    return NextResponse.json({
      type: 7,
      data: {
        embeds: [
          {
            ...embed,
            title: embed.title?.startsWith("✅") ? embed.title : `✅ ${embed.title ?? "Résolu"}`,
            color: COLOR_RESOLVED,
            footer: { text: `✅ Résolu par ${who}` },
          },
        ],
        components: TICKET_BUTTONS.none,
        allowed_mentions: { parse: [] },
      },
    });
  }

  return new NextResponse("unsupported interaction", { status: 400 });
}
