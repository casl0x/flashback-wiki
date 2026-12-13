"use client";

import { ChatBubble } from "@/app/_composents/chat/ChatBubble";
import { adminChatClose, adminChatMarkRead, adminChatSend } from "./chat-actions";

/**
 * Bulle de chat de l'admin : conversations privées (admins complets) et échanges
 * avec les auteurs de propositions (admins et éditeurs). Plusieurs fils ouverts :
 * la bulle affiche d'abord la liste pour choisir.
 */
export default function AdminChatWidget() {
  return (
    <ChatBubble
      endpoint="/api/admin/chat"
      side="admin"
      otherLabel={(t) => (t.kind === "admin" ? t.title : (t.subtitle ?? "Auteur"))}
      send={(t, text) => adminChatSend(t.key, text)}
      markRead={(t) => adminChatMarkRead(t.key)}
      close={(t) => adminChatClose(t.key)}
      note={(t) =>
        t.kind === "suggestion"
          ? "L'auteur reçoit chaque message en notification. Le fil s'efface à la validation ou au refus."
          : null
      }
    />
  );
}
