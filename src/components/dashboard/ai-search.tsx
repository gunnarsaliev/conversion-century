"use client";

import Markdoc, { type Config, type Node } from "@markdoc/markdoc";
import { activeTurn, openInteractions } from "eve/events";
import { useEveAgent } from "eve/react";
import {
  ArrowLeft,
  Check,
  CircleX,
  Copy,
  Database,
  Loader2,
  MoreHorizontal,
  Search,
  ShieldCheck,
} from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import {
  cardIds,
  ClientCards,
  ConsultationCards,
  createdOfferId,
  createdTask,
  OfferCreatedCard,
  TaskCreatedCard,
} from "@/components/dashboard/ai-search-cards";
import { ChatMenu } from "@/components/dashboard/chat-menu";
import { toast } from "sonner";

import {
  AiChatComposer,
  AiChatComposerEditor,
  AiChatComposerSubmit,
  AiChatComposerToolbar,
  AiChatComposerToolbarGroup,
} from "@/components/ai-chat/ai-chat-composer";
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtSearchResult,
  ChainOfThoughtSearchResults,
  ChainOfThoughtStep,
} from "@/components/ai-chat/chain-of-thought";
import {
  Confirmation,
  ConfirmationAction,
  ConfirmationActions,
  ConfirmationRequest,
  ConfirmationTitle,
} from "@/components/ai-chat/confirmation";
import { ModelPicker, readAgentModel } from "@/components/ai-chat/model-picker";
import { Button } from "@/components/ui/button";
import { createChat, getChat, saveChat, type SavedChat } from "@/lib/ai-chat-actions";
import { AI_CHAT_RENAMED, notifyChatsChanged, type ChatRenamed } from "@/lib/ai-chat-events";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Dashboard AI search — talks to the eve agent in agent/ (/eve/v1/*)
// ---------------------------------------------------------------------------
//
// Questions about the Payload database, answered in markdown with relative
// links to dashboard records. The agent only reads, except that it can
// create an offer once the user approves it here (agent/tools/create_offer.ts).
//
// Chat history: each conversation is saved per user in Payload (`ai-chats`,
// src/lib/ai-chat-actions.ts) and lives at `?chat=<id>`. The sidebar's
// recent-chats list (recent-chats.tsx) refreshes on AI_CHATS_CHANGED.

const EXAMPLE_KEYS = ["example1", "example2", "example3", "example4"] as const;

// Every link in an answer opens in a new tab, so the conversation stays put.
const markdocConfig = {
  nodes: {
    link: {
      ...Markdoc.nodes.link,
      transform(node: Node, config: Config) {
        return new Markdoc.Tag(
          "a",
          { ...node.transformAttributes(config), target: "_blank", rel: "noopener noreferrer" },
          node.transformChildren(config),
        );
      },
    },
  },
};

// The agent's markdown, rendered with Markdoc (already used by the docs site).
const Markdown = ({ text }: { text: string }) => {
  const content = React.useMemo(
    () =>
      Markdoc.renderers.react(Markdoc.transform(Markdoc.parse(text), markdocConfig), React),
    [text],
  );
  return (
    <div className="prose max-w-none dark:prose-invert prose-a:text-primary-700 prose-a:underline-offset-2 dark:prose-a:text-primary-300 prose-table:text-sm prose-headings:font-semibold [&>*>:first-child]:mt-0 [&>*>:last-child]:mb-0">
      {content}
    </div>
  );
};

// Animated WebGL orb above the empty state (src/components/shader5.tsx).
// Loaded in the browser only, so three.js stays out of the server render and
// the initial bundle; a soft circle stands in while it loads.
const orbPlaceholder = () => <div className="size-full rounded-full bg-primary/15" />;
const Shader5 = dynamic(() => import("@/components/shader5").then((mod) => mod.Shader5), {
  ssr: false,
  loading: orbPlaceholder,
});
// Stable, so the shader's uniforms aren't rebuilt on every keystroke.
const SHADER_UNIFORMS = {};

const ShaderOrb = () => {
  return (
    <div className="mx-auto mb-5 size-24 overflow-hidden rounded-full sm:size-28">
      <Shader5 uniforms={SHADER_UNIFORMS} className="h-full max-h-none min-h-0" />
    </div>
  );
};

// Fills the dashboard panel's scroll area (100svh minus the phone's top bar and
// the main padding p-3/sm:p-4/md:p-6) so the composer can sit at the bottom.
const PANEL_HEIGHT = cn(
  "min-h-[calc(100svh-var(--dashboard-bar)-1.5rem)] sm:min-h-[calc(100svh-var(--dashboard-bar)-2rem)]",
  "md:min-h-[calc(100svh-var(--dashboard-bar)-3rem)]",
);

// The thread and the composer share one centered column.
const COLUMN = "mx-auto w-full max-w-3xl";

// ---------------------------------------------------------------------------
// Messages — the question as a heading, then the answer across the full
// column: steps, text, cards, actions
// ---------------------------------------------------------------------------

type AgentSnapshot = ReturnType<typeof useEveAgent>;
type AgentMessage = AgentSnapshot["messages"][number];
type AgentPart = AgentMessage["parts"][number];
type ToolPart = Extract<AgentPart, { type: "tool" }>;

const textOf = (message: AgentMessage) =>
  message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");

// Approval options: a "no" renders quieter than a "yes". (No \b for the
// Bulgarian words: in JS it only knows ASCII word characters.)
const DECLINE_PATTERN = /reject|deny|denied|decline|cancel|^no$|отказ|откаж|^не$/i;
const isDecline = (option: { id: string; label: string }) =>
  DECLINE_PATTERN.test(option.id.trim()) || DECLINE_PATTERN.test(option.label.trim());

// "findClients" / "payload__findClients" → "Clients" for the step badge.
const toolTopic = (name: string) => {
  const base = name.split(/__|\.|:/).at(-1) ?? name;
  const topic = base.replace(/^(find|get|count|search|list)_?/i, "").replace(/[_-]+/g, " ");
  return topic ? topic.charAt(0).toUpperCase() + topic.slice(1).replace(/([a-z])([A-Z])/g, "$1 $2") : null;
};

// The search steps of one reply.
const SearchSteps = ({ parts, streaming }: { parts: ToolPart[]; streaming: boolean }) => {
  const t = useTranslations("AiSearch");
  const running = parts.some((part) => part.state !== "completed" && part.state !== "failed");
  // Controlled: open while the reply streams in, then up to the user. (An
  // uncontrolled defaultOpen that flips when streaming ends makes Base UI warn.)
  const [open, setOpen] = React.useState(streaming);
  return (
    <ChainOfThought open={open} onOpenChange={setOpen} className="px-0.5">
      <ChainOfThoughtHeader>
        {running ? t("searching") : t("stepsTitle", { count: parts.length })}
      </ChainOfThoughtHeader>
      <ChainOfThoughtContent>
        {parts.map((part) => {
          const active = part.state !== "completed" && part.state !== "failed";
          const topic = toolTopic(part.name);
          return (
            <ChainOfThoughtStep
              key={part.callId}
              icon={active ? Loader2 : part.state === "failed" ? CircleX : Search}
              status={active ? "active" : "complete"}
              label={active ? t("searching") : part.state === "failed" ? t("stepFailed") : t("searched")}
            >
              {topic ? (
                <ChainOfThoughtSearchResults>
                  <ChainOfThoughtSearchResult>{topic}</ChainOfThoughtSearchResult>
                </ChainOfThoughtSearchResults>
              ) : null}
            </ChainOfThoughtStep>
          );
        })}
      </ChainOfThoughtContent>
    </ChainOfThought>
  );
};

const CopyAnswer = ({ text }: { text: string }) => {
  const t = useTranslations("AiSearch");
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={t("copy")}
      title={t("copy")}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        toast.success(t("copied"));
        window.setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
    </Button>
  );
};

// A question. Long ones (pasted text) are set smaller, so they don't shout.
const UserMessage = ({ message, first }: { message: AgentMessage; first: boolean }) => {
  const text = textOf(message);
  return (
    <div className={cn(!first && "border-t pt-8")}>
      <h2
        className={cn(
          "font-medium wrap-anywhere whitespace-pre-wrap",
          text.length > 200 ? "text-base" : first ? "text-2xl leading-snug tracking-tight" : "text-xl leading-snug",
        )}
      >
        {text}
      </h2>
    </div>
  );
};

// Until the first words or search step arrive.
const Thinking = () => {
  const t = useTranslations("AiSearch");
  return (
    <p className="text-muted-foreground flex items-center gap-2 text-sm">
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      {t("thinking")}
    </p>
  );
};

// Search tools in a row become one steps list; cards and the offer tool
// render where they occur; text renders as markdown.
const AssistantMessage = ({ message, streaming }: { message: AgentMessage; streaming: boolean }) => {
  const t = useTranslations("AiSearch");
  const nodes: React.ReactNode[] = [];
  let steps: ToolPart[] = [];
  const flushSteps = () => {
    if (steps.length === 0) return;
    nodes.push(<SearchSteps key={`steps-${steps[0]!.callId}`} parts={steps} streaming={streaming} />);
    steps = [];
  };

  message.parts.forEach((part, index) => {
    if (part.type === "text") {
      flushSteps();
      nodes.push(<Markdown key={part.id ?? index} text={part.text} />);
      return;
    }
    if (part.type !== "tool" || part.kind === "control") return;
    // agent/tools/show_consultation.ts → consultation cards.
    if (part.name.endsWith("show_consultation")) {
      flushSteps();
      if (part.state === "completed") nodes.push(<ConsultationCards key={part.callId} ids={cardIds(part.output)} />);
      return;
    }
    // agent/tools/show_client.ts → client detail cards.
    if (part.name.endsWith("show_client")) {
      flushSteps();
      if (part.state === "completed") nodes.push(<ClientCards key={part.callId} ids={cardIds(part.output)} />);
      return;
    }
    // agent/tools/create_offer.ts → the new offer, with its PDF. While it
    // waits for approval, the confirmation card below the thread stands in.
    if (part.name.endsWith("create_offer")) {
      flushSteps();
      const offerId = part.state === "completed" ? createdOfferId(part.output) : null;
      if (offerId !== null) {
        nodes.push(<OfferCreatedCard key={part.callId} id={offerId} />);
      } else if (part.state !== "approval") {
        const creating = part.state === "requested" || part.state === "running";
        nodes.push(
          <p key={part.callId} className="text-muted-foreground flex items-center gap-1.5 text-xs">
            {creating && <Loader2 className="size-3 animate-spin" aria-hidden="true" />}
            {creating ? t("creatingOffer") : t("offerNotCreated")}
          </p>,
        );
      }
      return;
    }
    // agent/tools/create_task.ts → the new task, with a link to open it.
    if (part.name.endsWith("create_task")) {
      flushSteps();
      const task = part.state === "completed" ? createdTask(part.output) : null;
      if (task) {
        nodes.push(<TaskCreatedCard key={part.callId} task={task} />);
      } else if (part.state !== "approval") {
        const creating = part.state === "requested" || part.state === "running";
        nodes.push(
          <p key={part.callId} className="text-muted-foreground flex items-center gap-1.5 text-xs">
            {creating && <Loader2 className="size-3 animate-spin" aria-hidden="true" />}
            {creating ? t("creatingTask") : t("taskNotCreated")}
          </p>,
        );
      }
      return;
    }
    steps.push(part);
  });
  flushSteps();

  const text = textOf(message);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <span className="sr-only">{t("assistantName")}</span>
      {streaming && nodes.length === 0 ? <Thinking /> : nodes}
      {!streaming && text ? (
        <div className="-ml-2 flex items-center gap-1">
          <CopyAnswer text={text} />
        </div>
      ) : null}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Earlier sessions of a continued chat
// ---------------------------------------------------------------------------
//
// Rendered from their saved events by a read-only eve store each (no session,
// no resume, so it never connects). Each also reports its plain-text
// transcript, which the live session receives as context.

const TRANSCRIPT_LIMIT = 24_000;

const transcriptOf = (messages: readonly AgentMessage[]) =>
  messages
    .map((message) => `${message.role === "user" ? "User" : "Assistant"}: ${textOf(message).trim()}`)
    .filter((line) => !line.endsWith(":"))
    .join("\n\n");

const ArchivedSession = ({
  events,
  first,
  onTranscript,
}: {
  events: SavedChat["events"];
  /** The chat's oldest session: starts with its very first question. */
  first: boolean;
  onTranscript: (text: string) => void;
}) => {
  const archive = useEveAgent({ initialEvents: events });
  const transcript = transcriptOf(archive.messages);
  React.useEffect(() => onTranscript(transcript), [onTranscript, transcript]);

  return archive.messages.map((message, index) =>
    message.role === "user" ? (
      <UserMessage key={message.id} message={message} first={first && index === 0} />
    ) : (
      <AssistantMessage key={message.id} message={message} streaming={false} />
    ),
  );
};

// ---------------------------------------------------------------------------
// Prompt history: ↑ / ↓ in the composer, like a terminal
// ---------------------------------------------------------------------------
//
// The last 50 questions sent from this browser (localStorage), plus the
// ones in the open chat. ↑ on the first line steps back, ↓ on the last line
// steps forward and finally restores what was being typed.

const PROMPT_HISTORY_KEY = "cc-ai-search-prompts";
const PROMPT_HISTORY_SIZE = 50;

const readStoredPrompts = (): string[] => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(PROMPT_HISTORY_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
};

const rememberPrompt = (prompt: string) => {
  try {
    const prompts = readStoredPrompts().filter((item) => item !== prompt);
    prompts.push(prompt);
    window.localStorage.setItem(PROMPT_HISTORY_KEY, JSON.stringify(prompts.slice(-PROMPT_HISTORY_SIZE)));
  } catch {
    // Private mode or storage full: history just isn't kept.
  }
};

// The open chat's top bar: back to the start screen, title, "…" menu. The
// negative margins reach the panel's edges through #dashboard-main's padding.
const ChatHeader = ({
  saved,
  backDisabled,
  onBack,
}: {
  /** Null until a new chat has been saved. */
  saved: { id: number; title: string } | null;
  backDisabled: boolean;
  onBack: () => void;
}) => {
  const t = useTranslations("AiSearch");
  const tChats = useTranslations("RecentChats");
  return (
    <header className="sticky top-0 z-20 -mx-3 -mt-3 flex h-13 items-center gap-2 border-b bg-white px-3 sm:-mx-4 sm:-mt-4 md:-mx-6 md:-mt-6 md:px-4 dark:bg-background">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("newSearch")}
        title={t("newSearch")}
        disabled={backDisabled}
        onClick={onBack}
      >
        <ArrowLeft aria-hidden="true" />
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-center text-sm font-medium">{saved?.title}</h1>
      {saved ? (
        <ChatMenu
          chat={saved}
          trigger={
            <Button variant="ghost" size="icon" aria-label={tChats("actions", { title: saved.title })}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          }
          onDeleted={onBack}
        />
      ) : (
        <span className="size-8 shrink-0" />
      )}
    </header>
  );
};

type ChatProps = {
  /** A saved chat to resume, or undefined for a new one. */
  chat?: SavedChat;
  /** Id and current title, once the chat is saved. */
  saved: { id: number; title: string } | null;
  /** Text to put back in the composer (a message the old session refused). */
  initialDraft?: string;
  /** Called once a new conversation has been saved, with its id and title. */
  onCreated: (id: number, title: string) => void;
  /** Starts a new search (clears `?chat`). */
  onNew: () => void;
  /**
   * The restored chat's eve session can't be resumed: carry the chat on in
   * a new session (the host remounts with `chat.events` archived).
   */
  onSessionLost: (unsent: string) => void;
};

const Chat = ({ chat, saved, initialDraft = "", onCreated, onNew, onSessionLost }: ChatProps) => {
  const t = useTranslations("AiSearch");
  const locale = useLocale();
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = React.useState(initialDraft);

  // Earlier sessions of this chat (fixed for this mount) and their text.
  const archived = React.useMemo(() => chat?.archived ?? [], [chat]);
  const transcripts = React.useRef<string[]>([]);
  const transcriptSetters = React.useMemo(
    () =>
      archived.map((_, index) => (text: string) => {
        transcripts.current[index] = text;
      }),
    [archived],
  );
  const lastSentRef = React.useRef("");

  // Saving: the chat doc is created when eve creates the session, then
  // updated with the stream after every finished turn.
  const chatIdRef = React.useRef<Promise<number | null> | null>(
    chat ? Promise.resolve(chat.id) : null,
  );
  const firstMessageRef = React.useRef("");
  const liveTurnFinished = React.useRef(false);

  const save = (snapshot: Pick<AgentSnapshot, "session" | "events">) => {
    void chatIdRef.current?.then((id) => {
      if (id === null) return;
      return saveChat(id, { session: snapshot.session ?? null, events: snapshot.events, archived })
        .then(notifyChatsChanged)
        .catch(() => undefined);
    });
  };

  const agent = useEveAgent({
    initialEvents: chat?.events,
    initialSession: chat?.session ?? undefined,
    resume: Boolean(chat?.session),
    // Today's date and the UI language, for "last week" and reply language.
    // A continued chat also sends its earlier conversation on every turn
    // (clientContext isn't kept in the session's history).
    prepareSend: (input) => {
      const previousConversation = transcripts.current.filter(Boolean).join("\n\n").slice(-TRANSCRIPT_LIMIT);
      return {
        ...input,
        clientContext: {
          today: new Date().toISOString().slice(0, 10),
          uiLanguage: locale,
          // The composer's model choice; the channel allowlists it.
          model: readAgentModel(),
          ...(previousConversation && { previousConversation }),
        },
      };
    },
    onSessionChange: (session) => {
      if (!session || chatIdRef.current) return;
      chatIdRef.current = createChat({
        sessionId: session.sessionId,
        firstMessage: firstMessageRef.current,
      })
        .then((created) => {
          if (!created) return null;
          onCreated(created.id, created.title);
          notifyChatsChanged();
          return created.id;
        })
        .catch(() => null);
    },
    onFinish: (snapshot) => {
      liveTurnFinished.current = true;
      save(snapshot);
    },
    // A restored session that can't be resumed (expired, or gone after a
    // dev-server reset): continue the chat in a new session instead.
    onError: () => {
      if (chat?.session && !liveTurnFinished.current) onSessionLost(lastSentRef.current);
    },
  });

  const turnOpen = activeTurn(agent.view) !== undefined;
  const isBusy = agent.status === "busy" || turnOpen;
  const isResuming = agent.status === "resuming";
  // Budget prompts and other questions the agent asks the user.
  const pending = openInteractions(agent.view).filter(
    (item) => item.request.kind !== "sign-in" && item.answer === undefined,
  );

  // A turn waiting for an answer hasn't finished, so onFinish doesn't run.
  // Save it as well, or leaving now would lose the question. Not when it was
  // already waiting as the chat was opened: that's saved.
  const waitingOn = pending.map((item) => item.interactionId).join(" ");
  const [restoredWaitingOn] = React.useState(waitingOn);
  const saveWaiting = React.useEffectEvent(() => save(agent));
  React.useEffect(() => {
    if (waitingOn && waitingOn !== restoredWaitingOn) saveWaiting();
  }, [waitingOn, restoredWaitingOn]);

  const submit = (text: string) => {
    const message = text.trim();
    if (!message || isResuming) return;
    if (!firstMessageRef.current) firstMessageRef.current = message;
    lastSentRef.current = message;
    rememberPrompt(message);
    history.current = null;
    setDraft("");
    void agent.send(message);
  };

  // ↑ / ↓ prompt history. `history.current`: the list being browsed and the
  // position in it, plus what was typed before browsing started.
  const history = React.useRef<{ prompts: string[]; index: number; typed: string } | null>(null);
  const browseHistory = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const el = event.currentTarget;
    const before = el.value.slice(0, el.selectionStart);
    const after = el.value.slice(el.selectionEnd);
    const up = event.key === "ArrowUp" && !before.includes("\n");
    const down = event.key === "ArrowDown" && !after.includes("\n") && history.current !== null;
    if (!up && !down) return;

    if (!history.current) {
      const chatPrompts = agent.messages.filter((m) => m.role === "user").map(textOf);
      const stored = readStoredPrompts();
      const prompts = [...stored.filter((p) => !chatPrompts.includes(p)), ...chatPrompts].filter(Boolean);
      if (prompts.length === 0) return;
      history.current = { prompts, index: prompts.length, typed: el.value };
    }
    const state = history.current;
    const index = up ? Math.max(0, state.index - 1) : state.index + 1;
    event.preventDefault();
    if (index >= state.prompts.length) {
      setDraft(state.typed);
      history.current = null;
    } else {
      state.index = index;
      setDraft(state.prompts[index]!);
    }
    // Caret to the end, after React applies the value.
    requestAnimationFrame(() => {
      const length = el.value.length;
      el.setSelectionRange(length, length);
    });
  };

  const reset = () => {
    onNew();
    setDraft("");
    inputRef.current?.focus();
  };

  const hasConversation = agent.messages.length > 0 || archived.length > 0;

  // Keep the newest reply in view above the pinned composer as it streams in.
  const endRef = React.useRef<HTMLDivElement>(null);
  const lastMessage = agent.messages.at(-1);
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [agent.messages.length, lastMessage, pending.length]);

  const busyState = isBusy ? { busy: true, onStop: () => void agent.cancel() } : { busy: false };

  // Shared by the start screen and the conversation.
  const composer = (
    <AiChatComposer
      aria-label={t("label")}
      onSubmit={(event) => {
        event.preventDefault();
        submit(draft);
      }}
    >
      <AiChatComposerEditor
        id="ai-search-input"
        ref={inputRef}
        autoFocus
        aria-label={t("label")}
        value={draft}
        disabled={isResuming}
        placeholder={hasConversation ? t("followUp") : t("placeholder")}
        onChange={(event) => {
          history.current = null;
          setDraft(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && hasConversation && !isBusy) reset();
          browseHistory(event);
        }}
      />
      <AiChatComposerToolbar>
        <AiChatComposerToolbarGroup>
          <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 px-2 text-xs">
            <Database className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t("scope")}</span>
          </span>
        </AiChatComposerToolbarGroup>
        <AiChatComposerToolbarGroup side="end">
          <ModelPicker className="h-9 rounded-full px-3 text-sm" />
          <AiChatComposerSubmit
            {...busyState}
            disabled={!draft.trim() || isResuming}
            sendLabel={t("send")}
            stopLabel={t("stop")}
          />
        </AiChatComposerToolbarGroup>
      </AiChatComposerToolbar>
    </AiChatComposer>
  );

  // Start screen: heading, composer, example questions.
  if (!hasConversation) {
    return (
      <div className={cn("flex w-full flex-col items-center justify-center px-1 py-8", PANEL_HEIGHT)}>
        <div className={cn("flex flex-col gap-6", COLUMN)}>
          <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col items-center gap-2 text-center duration-500 motion-reduce:animate-none">
            <div aria-hidden="true">
              <ShaderOrb />
            </div>
            <h1 className="text-3xl font-medium tracking-tight">{t("title")}</h1>
            <p className="text-muted-foreground text-sm">{t("description")}</p>
          </div>

          <div className="animate-in fade-in slide-in-from-bottom-3 flex flex-col gap-4 delay-100 duration-500 fill-mode-both motion-reduce:animate-none">
            {composer}
            <div className="flex flex-wrap justify-center gap-2">
              {EXAMPLE_KEYS.map((key) => (
                <Button
                  key={key}
                  type="button"
                  variant="outline"
                  onClick={() => submit(t(key))}
                  disabled={isResuming}
                  className="max-w-full rounded-full bg-white px-4 font-normal dark:bg-input/30"
                >
                  <span className="truncate">{t(key)}</span>
                </Button>
              ))}
            </div>
          </div>

          <p className="text-muted-foreground text-center text-xs">{t("readOnly")}</p>
        </div>
      </div>
    );
  }

  // Conversation: header, thread, and the composer pinned below.
  return (
    <div className={cn("flex w-full flex-col", PANEL_HEIGHT)}>
      {/* Leaving mid-answer would lose it: it's saved when the turn ends or
          pauses for an approval. */}
      <ChatHeader saved={saved} backDisabled={isBusy && pending.length === 0} onBack={reset} />

      <div className={cn("flex flex-col gap-8 py-8 md:py-10", COLUMN)} aria-live="polite">
        {archived.map((events, index) => (
          <ArchivedSession
            key={index}
            events={events}
            first={index === 0}
            onTranscript={transcriptSetters[index]!}
          />
        ))}
        {archived.length > 0 ? (
          <div role="separator" className="text-muted-foreground flex items-center gap-3 text-xs">
            <span className="bg-border h-px flex-1" />
            {t("continued")}
            <span className="bg-border h-px flex-1" />
          </div>
        ) : null}
        {agent.messages.map((message, index) =>
          message.role === "user" ? (
            <UserMessage key={message.id} message={message} first={index === 0 && archived.length === 0} />
          ) : (
            <AssistantMessage
              key={message.id}
              message={message}
              streaming={isBusy && index === agent.messages.length - 1}
            />
          ),
        )}

        {pending.map(({ interactionId, request }) => (
          <div key={interactionId}>
            <Confirmation approval={{ id: interactionId }} state="approval-requested">
              <ConfirmationRequest>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <ConfirmationTitle className="whitespace-pre-line">{request.prompt}</ConfirmationTitle>
                </div>
              </ConfirmationRequest>
              <ConfirmationActions>
                {request.options?.map((option) => (
                  <ConfirmationAction
                    key={option.id}
                    variant={isDecline(option) ? "ghost" : "default"}
                    disabled={isResuming}
                    onClick={() => void agent.respond([{ interactionId, optionId: option.id }])}
                  >
                    {option.label}
                  </ConfirmationAction>
                ))}
              </ConfirmationActions>
            </Confirmation>
          </div>
        ))}

        {isBusy && agent.messages.at(-1)?.role === "user" && (
          <Thinking />
        )}

        {agent.error && (
          <p role="alert" className="text-destructive text-sm">
            {t("error")}
          </p>
        )}
        {/* scroll-mb clears the pinned composer below. */}
        <div ref={endRef} aria-hidden="true" className="scroll-mb-40" />
      </div>

      {/* Pinned to the panel's bottom edge; the thread fades out behind it. */}
      <div className="sticky bottom-0 z-10 -mx-1 mt-auto -mb-3 bg-white px-1 pb-3 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-8 before:bg-linear-to-t before:from-white sm:-mb-4 md:-mb-6 dark:bg-background dark:before:from-background">
        <div className={cn("flex flex-col gap-2", COLUMN)}>
          {composer}
          <p className="text-muted-foreground flex items-center justify-center gap-1.5 text-center text-xs">
            <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
            {t("railNote")}
          </p>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Host: which chat is open
// ---------------------------------------------------------------------------
//
// useEveAgent reads its session once, so a different chat needs a fresh
// <Chat>. The host remounts it only when `?chat=` points somewhere the
// mounted chat isn't: a new conversation writes its own id into the URL
// (history.replaceState) without remounting mid-answer, while the sidebar's
// links and "New search" switch chats.

// `awaitingUrl`: a chat just created here whose id may not have reached
// useSearchParams yet; until it does, the old URL isn't a navigation.
type Open =
  | { key: number; chatId: null }
  | { key: number; chatId: number; chat?: SavedChat | null; title?: string; awaitingUrl?: boolean; draft?: string };

const parseChatId = (value: string | null) => {
  const id = value ? Number(value) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
};

const AiSearch = () => {
  const t = useTranslations("AiSearch");
  const router = useRouter();
  const pathname = usePathname();
  const urlChatId = parseChatId(useSearchParams().get("chat"));

  const [open, setOpen] = React.useState<Open>(() =>
    urlChatId === null ? { key: 0, chatId: null } : { key: 0, chatId: urlChatId },
  );

  const awaitingUrl = "awaitingUrl" in open && open.awaitingUrl === true;
  if (awaitingUrl && urlChatId === open.chatId) {
    setOpen({ ...open, awaitingUrl: false });
  } else if (!awaitingUrl && urlChatId !== open.chatId) {
    // The URL moved to another chat (sidebar link, back/forward, New search).
    setOpen(
      urlChatId === null
        ? { key: open.key + 1, chatId: null }
        : { key: open.key + 1, chatId: urlChatId },
    );
  }

  // Load a saved chat the first time it's opened.
  const needsLoad = open.chatId !== null && !("chat" in open);
  React.useEffect(() => {
    if (!needsLoad || open.chatId === null) return;
    let cancelled = false;
    const { key, chatId } = open;
    getChat(chatId)
      .catch(() => null)
      .then((chat) => {
        if (!cancelled) setOpen((current) => (current.key === key ? { key, chatId, chat, title: chat?.title } : current));
      });
    return () => {
      cancelled = true;
    };
  }, [needsLoad, open]);

  const onCreated = React.useCallback(
    (id: number, title: string) => {
      // Same instance keeps streaming: record the id without remounting.
      setOpen((current) => ({ key: current.key, chatId: id, chat: null, title, awaitingUrl: true }));
      window.history.replaceState(null, "", `${pathname}?chat=${id}`);
    },
    [pathname],
  );

  // Same chat, new eve session: the current stream joins the archived ones.
  const onSessionLost = React.useCallback((unsent: string) => {
    setOpen((current) => {
      if (!("chat" in current) || !current.chat) return current;
      const { chat } = current;
      return {
        key: current.key + 1,
        chatId: current.chatId,
        chat: {
          ...chat,
          archived: chat.events.length > 0 ? [...chat.archived, chat.events] : chat.archived,
          events: [],
          session: null,
        },
        title: current.title,
        draft: unsent,
      };
    });
  }, []);

  // Renamed from the sidebar or the header's own menu.
  React.useEffect(() => {
    const onRenamed = (event: Event) => {
      const { id, title } = (event as CustomEvent<ChatRenamed>).detail;
      setOpen((current) => (current.chatId === id ? { ...current, title } : current));
    };
    window.addEventListener(AI_CHAT_RENAMED, onRenamed);
    return () => window.removeEventListener(AI_CHAT_RENAMED, onRenamed);
  }, []);

  const onNew = React.useCallback(() => {
    if (open.chatId === null) setOpen((current) => ({ key: current.key + 1, chatId: null }));
    else router.push(pathname);
  }, [open.chatId, pathname, router]);

  if (needsLoad) {
    return (
      <p className="flex items-center justify-center gap-2 pt-24 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        {t("loading")}
      </p>
    );
  }

  // `chat: null` is either a chat this instance just created (keep it) or one
  // that couldn't be loaded / isn't the user's (start a new search instead).
  const chat = "chat" in open && open.chat ? open.chat : undefined;
  const saved =
    open.chatId !== null && open.title !== undefined ? { id: open.chatId, title: open.title } : null;
  return (
    <Chat
      key={open.key}
      chat={chat}
      saved={saved}
      initialDraft={"draft" in open ? open.draft : undefined}
      onCreated={onCreated}
      onNew={onNew}
      onSessionLost={onSessionLost}
    />
  );
};

export { AiSearch };
