import { timingSafeEqual } from "node:crypto";

// The shared secret (env AGENT_API_SECRET) the eve agent's write tools send
// in `X-Agent-Secret` to the app's /api/agent/* routes. Constant-time check.
export function agentSecretMatches(given: string | null): boolean {
  const secret = process.env.AGENT_API_SECRET;
  if (!secret || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
