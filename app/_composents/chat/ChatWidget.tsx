"use client";

import {
  markConversationRead,
  replyToSuggestionChat,
  replyToTeam,
} from "@/app/_composents/user/chat-actions";
import { useUser } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { ChatBubble } from "./ChatBubble";
import { OPEN_CHAT_EVENT } from "./open-chat";

/**
 * Bulle du membre : messages privés de l'admin et questions de la modération
 * sur ses propositions en attente. Dans /admin, c'est la bulle admin qui s'affiche.
 */
export function ChatWidget() {
  const { isLoaded, isSignedIn } = useUser();
  const pathname = usePathname();
  if (!isLoaded || !isSignedIn || pathname.startsWith("/admin")) return null;
  return (
    <ChatBubble
      endpoint="/api/messages"
      side="user"
      openEvent={OPEN_CHAT_EVENT}
      otherLabel={(t) => (t.kind === "admin" ? "Admin" : "Modération")}
      send={(t, text) => (t.kind === "admin" ? replyToTeam(text) : replyToSuggestionChat(t.key.slice(2), text))}
      markRead={() => markConversationRead()}
      note={(t) =>
        t.kind === "suggestion"
          ? "Question de la modération sur ta proposition. Ce fil s'efface dès qu'elle est validée ou refusée."
          : null
      }
    />
  );
}
