"use server";

import type { ClientSessionState, SessionStreamEvent } from "eve/client";
import { headers as getHeaders } from "next/headers";
import { getPayload } from "payload";
import config from "@payload-config";

import { CHAT_TITLE_MAX_LENGTH } from "@/lib/ai-chat-title";

// ---------------------------------------------------------------------------
// AI search chat history (Server Actions, Payload local API)
// ---------------------------------------------------------------------------
//
// The user always comes from the request headers, never the client, and every
// call runs with overrideAccess: false so the `ai-chats` access rules apply:
// a user only ever reads or changes their own chats (admins can browse all
// of them in /admin, not here).

export type ChatSummary = { id: number; title: string; lastMessageAt: string | null };

export type SavedChat = {
  id: number;
  title: string;
  session: ClientSessionState | null;
  /** The current eve session's stream. */
  events: SessionStreamEvent[];
  /**
   * Streams of earlier sessions, oldest first. A chat whose session could no
   * longer be resumed carries on in a new session; the old part stays here.
   */
  archived: SessionStreamEvent[][];
};

// The `events` JSON field holds either the stream (a chat that never changed
// session) or { archived, current } once it has. No schema change needed.
type StoredEvents =
  | SessionStreamEvent[]
  | { archived: SessionStreamEvent[][]; current: SessionStreamEvent[] };

const readEvents = (value: unknown): { events: SessionStreamEvent[]; archived: SessionStreamEvent[][] } => {
  if (Array.isArray(value)) return { events: value as SessionStreamEvent[], archived: [] };
  if (value && typeof value === "object" && "current" in value) {
    const stored = value as { archived?: unknown; current?: unknown };
    return {
      events: Array.isArray(stored.current) ? (stored.current as SessionStreamEvent[]) : [],
      archived: Array.isArray(stored.archived)
        ? (stored.archived.filter(Array.isArray) as SessionStreamEvent[][])
        : [],
    };
  }
  return { events: [], archived: [] };
};

async function getSignedInUser() {
  const headers = await getHeaders();
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers });
  return { payload, user };
}

const TITLE_LENGTH = 60;

const toTitle = (text: string) => {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > TITLE_LENGTH
    ? `${oneLine.slice(0, TITLE_LENGTH - 1).trimEnd()}…`
    : oneLine || "Untitled";
};

/** The signed-in user's own chats, newest first (admins included: only their own). */
export async function listMyChats(limit = 30): Promise<ChatSummary[]> {
  const { payload, user } = await getSignedInUser();
  if (!user) return [];

  const { docs } = await payload.find({
    collection: "ai-chats",
    where: { owner: { equals: user.id } },
    select: { title: true, lastMessageAt: true },
    sort: "-lastMessageAt",
    limit,
    depth: 0,
    overrideAccess: false,
    user,
  });
  return docs.map((doc) => ({
    id: doc.id,
    title: doc.title,
    lastMessageAt: doc.lastMessageAt ?? null,
  }));
}

/** One of the signed-in user's chats, or null if it doesn't exist or isn't theirs. */
export async function getChat(id: number): Promise<SavedChat | null> {
  const { payload, user } = await getSignedInUser();
  if (!user || !Number.isInteger(id)) return null;

  const { docs } = await payload.find({
    collection: "ai-chats",
    // Own chats only, even for admins: the dashboard is a personal view.
    where: { and: [{ id: { equals: id } }, { owner: { equals: user.id } }] },
    limit: 1,
    depth: 0,
    overrideAccess: false,
    user,
  });
  const doc = docs[0];
  if (!doc) return null;

  return {
    id: doc.id,
    title: doc.title,
    session: (doc.session as ClientSessionState | null) ?? null,
    ...readEvents(doc.events),
  };
}

/** Records a new chat as soon as eve creates its session. */
export async function createChat(input: {
  sessionId: string;
  firstMessage: string;
}): Promise<{ id: number; title: string } | null> {
  const { payload, user } = await getSignedInUser();
  if (!user || !input.sessionId) return null;

  const doc = await payload.create({
    collection: "ai-chats",
    data: {
      title: toTitle(input.firstMessage),
      sessionId: input.sessionId,
      // Set again by the collection's beforeChange hook from req.user.
      owner: user.id,
      lastMessageAt: new Date().toISOString(),
    },
    overrideAccess: false,
    user,
  });
  return { id: doc.id, title: doc.title };
}

/**
 * Stores the conversation after each finished turn, or when one pauses to ask. `archived`: earlier
 * sessions of a continued chat; the chat then also moves to the new session.
 */
export async function saveChat(
  id: number,
  input: {
    session: ClientSessionState | null;
    events: readonly SessionStreamEvent[];
    archived?: readonly (readonly SessionStreamEvent[])[];
  },
): Promise<void> {
  const { payload, user } = await getSignedInUser();
  if (!user) throw new Error("Not signed in");

  await payload.update({
    collection: "ai-chats",
    id,
    data: {
      // JSON fields: plain, serialisable values straight from the eve client.
      session: input.session ? { ...input.session } : null,
      ...(input.session?.sessionId && { sessionId: input.session.sessionId }),
      events: (input.archived?.length
        ? { archived: input.archived.map((events) => [...events]), current: [...input.events] }
        : [...input.events]) satisfies StoredEvents,
      lastMessageAt: new Date().toISOString(),
    },
    overrideAccess: false,
    user,
  });
}

/** Renames one of the signed-in user's own chats; returns the title as saved. */
export async function renameChat(id: number, title: string): Promise<string> {
  const { payload, user } = await getSignedInUser();
  if (!user) throw new Error("Not signed in");

  const saved = String(title).replace(/\s+/g, " ").trim().slice(0, CHAT_TITLE_MAX_LENGTH);
  if (!Number.isInteger(id) || !saved) throw new Error("Invalid input");

  // Own chats only, even for admins, as in getChat.
  const { docs } = await payload.update({
    collection: "ai-chats",
    where: { and: [{ id: { equals: id } }, { owner: { equals: user.id } }] },
    data: { title: saved },
    depth: 0,
    overrideAccess: false,
    user,
  });
  if (docs.length === 0) throw new Error("Chat not found");
  return saved;
}

export async function deleteChat(id: number): Promise<void> {
  const { payload, user } = await getSignedInUser();
  if (!user) throw new Error("Not signed in");

  await payload.delete({ collection: "ai-chats", id, overrideAccess: false, user });
}
