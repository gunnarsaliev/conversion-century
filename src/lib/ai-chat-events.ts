// Fired on window when an AI search chat is created, saved or deleted, so the
// sidebar's recent-chats list (components/dashboard/recent-chats.tsx) reloads.
export const AI_CHATS_CHANGED = "ai-chats:changed";

export const notifyChatsChanged = () => window.dispatchEvent(new Event(AI_CHATS_CHANGED));

// One chat's title changed (its "…" menu): the open chat's header follows.
export const AI_CHAT_RENAMED = "cc:ai-chat-renamed";
export type ChatRenamed = { id: number; title: string };
export const notifyChatRenamed = (detail: ChatRenamed) => {
  window.dispatchEvent(new CustomEvent<ChatRenamed>(AI_CHAT_RENAMED, { detail }));
  notifyChatsChanged();
};
