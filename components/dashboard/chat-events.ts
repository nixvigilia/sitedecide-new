const CHATS_CHANGED = "sitedecide:chats-changed";

export function notifyChatsChanged() {
  window.dispatchEvent(new Event(CHATS_CHANGED));
}

export function onChatsChanged(listener: () => void) {
  window.addEventListener(CHATS_CHANGED, listener);
  return () => window.removeEventListener(CHATS_CHANGED, listener);
}
