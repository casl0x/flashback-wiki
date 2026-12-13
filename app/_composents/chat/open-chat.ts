// Ouvre le chat du membre (ChatWidget) depuis n'importe où : notification, toast…
export const OPEN_CHAT_EVENT = "flashback:open-chat";

/** `key` : fil à ouvrir ("admin", "s:<id proposition>") ; sans, la liste des fils. */
export function openChat(key?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: key ?? null }));
}
