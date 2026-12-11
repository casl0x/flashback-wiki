// Ouvre le chat du membre (ChatWidget) depuis n'importe où : notification, toast…
export const OPEN_CHAT_EVENT = "flashback:open-chat";

export function openChat() {
  window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
}
