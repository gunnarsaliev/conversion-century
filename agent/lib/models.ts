// Models the dashboard AI search lets the user pick (composer model menu).
// Plain data, imported by the agent (dynamic `model`, channel allowlist) and
// by the dashboard UI. All are AI Gateway ids with tool use.
//
// Only models the AI Gateway free tier serves (checked 2026-12-04); others
// fail with 403 "Free tier users do not have access to this model". With
// paid credits, add e.g. "openai/gpt-5.5" or "anthropic/claude-sonnet-5.5".

export type AgentModelProvider = "openai" | "google";

export type AgentModel = {
  id: string;
  /** Full name, in the menu. */
  label: string;
  /** Short name, on the composer button. */
  shortName: string;
  provider: AgentModelProvider;
  /** Second line in the menu; translated under AiSearch.model.hints. */
  hint: "balanced" | "reasoning" | "fast" | "fastest" | "google";
  /** Small tag after the name (translated under AiSearch.model.badges). */
  badge?: "default";
};

export const AGENT_MODELS = [
  { id: "openai/gpt-5.2", label: "GPT-5.2", shortName: "5.2", provider: "openai", hint: "balanced", badge: "default" },
  { id: "openai/gpt-5.1-thinking", label: "GPT-5.1 Thinking", shortName: "5.1 Thinking", provider: "openai", hint: "reasoning" },
  { id: "openai/gpt-5-mini", label: "GPT-5 mini", shortName: "5 mini", provider: "openai", hint: "fast" },
  { id: "openai/gpt-5.4-nano", label: "GPT-5.4 nano", shortName: "5.4 nano", provider: "openai", hint: "fastest" },
  { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash", shortName: "2.5 Flash", provider: "google", hint: "google" },
] as const satisfies readonly AgentModel[];

export type AgentModelId = (typeof AGENT_MODELS)[number]["id"];

export const DEFAULT_AGENT_MODEL: AgentModelId = "openai/gpt-5.2";

export const isAgentModel = (value: unknown): value is AgentModelId =>
  typeof value === "string" && AGENT_MODELS.some((model) => model.id === value);
