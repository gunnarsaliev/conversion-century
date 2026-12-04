import { defineAgent, defineDynamic } from "eve";

import { DEFAULT_AGENT_MODEL, isAgentModel } from "./lib/models";

// Dashboard AI search: answers questions about the Payload database through
// the read-only MCP connection in connections/payload.ts. No sandbox, shell
// or file tools. Its one write is tools/create_offer.ts, which the user
// approves in the chat before the app saves the offer.
export default defineAgent({
  // The model picked in the dashboard composer, per turn: the channel
  // (channels/eve.ts) copies the client's allowlisted choice onto the turn's
  // auth attributes. Anything else gets the default (GPT-5.2, the strongest
  // tool-use model on the AI Gateway free tier). List: lib/models.ts.
  model: defineDynamic((ctx) => {
    const picked = ctx.session.auth.current?.attributes.model;
    return isAgentModel(picked) ? picked : DEFAULT_AGENT_MODEL;
  }),
  reasoning: "low",
  defaultTools: false,
  limits: {
    // Per conversation: stop (and ask to continue) well before a search
    // could get expensive.
    sessionUsage: ({ window }) =>
      window.inputTokens - window.cacheReadTokens >= 400_000 ||
      window.outputTokens >= 40_000 ||
      (window.costUsd ?? 0) >= 2,
    // Saved chats (dashboard sidebar) can be continued for 30 idle days;
    // after that they open read-only. Spend is capped by sessionUsage above.
    sessionTimeoutMs: 30 * 24 * 60 * 60 * 1_000,
  },
});
