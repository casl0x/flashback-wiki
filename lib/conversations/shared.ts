// Types et limites partagés par le chat membre (ChatWidget) et l'admin (Annonces > Conversations).

export const CONVERSATION_TEXT_MAX = 1500;

export type ChatMessage = {
  id: string;
  fromAdmin: boolean;
  text: string;
  createdAt: string;
};

/**
 * Un fil du chat (bulle membre ou bulle admin) : la conversation privée avec l'admin (key "admin"), ou les
 * questions de la modération sur une proposition en attente (key "s:<id>").
 */
export type UserChatThread = {
  key: string;
  kind: "admin" | "suggestion";
  title: string;
  messages: ChatMessage[];
  /** Non-lus côté serveur (fil admin) ; pour une proposition, calculé dans le navigateur. */
  unread: number;
  /** Bulle admin : pseudo du membre, lien vers la page complète, fermeture possible. */
  subtitle?: string;
  href?: string;
  canClose?: boolean;
};

export type AdminConversationSummary = {
  id: string;
  clerkUserId: string;
  pseudo: string | null;
  lastMessageAt: string;
  lastText: string;
  lastFromAdmin: boolean;
  unread: number;
};

export type AdminConversation = AdminConversationSummary & { messages: ChatMessage[] };

export function cleanChatText(text: unknown): string {
  const t = typeof text === "string" ? text.trim() : "";
  if (!t) throw new Error("Le message ne peut pas être vide.");
  if (t.length > CONVERSATION_TEXT_MAX) throw new Error(`Message : ${CONVERSATION_TEXT_MAX} caractères maximum.`);
  return t;
}
