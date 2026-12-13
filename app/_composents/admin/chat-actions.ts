"use server";

import {
  closeConversation,
  getConversation,
  replyToConversation,
} from "@/app/admin/announcements/actions";
import { askSuggestionDetails } from "@/lib/admin/actions/moderation";

// Actions de la bulle admin (AdminChatWidget). Les droits sont vérifiés dans chaque action appelée.

/** Clé de fil : "c:<id conversation>" ou "s:<id proposition>". */
function parse(key: string) {
  const [kind, id] = [key.slice(0, 2), key.slice(2)];
  if (!id || (kind !== "c:" && kind !== "s:")) throw new Error("Conversation inconnue.");
  return { kind, id };
}

export async function adminChatSend(key: string, text: string) {
  const { kind, id } = parse(key);
  if (kind === "c:") return replyToConversation(id, text);
  const res = await askSuggestionDetails(id, text);
  if (!res.ok) throw new Error(res.error);
}

export async function adminChatMarkRead(key: string) {
  const { kind, id } = parse(key);
  if (kind === "c:") await getConversation(id);
}

export async function adminChatClose(key: string) {
  const { kind, id } = parse(key);
  if (kind === "c:") await closeConversation(id);
}
