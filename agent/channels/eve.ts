import { type AuthFn, localDev } from "eve/channels/auth";
import { type ClientContextValue, defaultEveAuth, eveChannel } from "eve/channels/eve";

import { appUrl } from "../lib/app-url";
import { isAgentModel } from "../lib/models";

// Only signed-in dashboard users may talk to the agent. The browser calls
// /eve/v1/* on the app's own domain, so Payload's `payload-token` cookie
// comes along; we ask Payload who it belongs to.
const payloadSession: AuthFn<Request> = async (request) => {
  const cookie = request.headers.get("cookie");
  if (!cookie?.includes("payload-token=")) return null;

  const response = await fetch(`${appUrl()}/api/users/me`, {
    headers: { cookie },
    cache: "no-store",
  });
  if (!response.ok) return null;

  const { user } = (await response.json()) as {
    user: { id: number | string; email?: string; role?: string } | null;
  };
  if (!user) return null;

  return {
    authenticator: "payload",
    principalId: String(user.id),
    principalType: "user",
    attributes: { role: user.role ?? "user" },
  };
};

export default eveChannel({
  auth: [payloadSession, localDev()],
  // The dashboard sends the model picked in its composer as
  // clientContext.model. Only allowlisted ids pass; agent.ts reads it from
  // the turn's auth attributes (each turn runs as its own caller).
  onMessage(ctx) {
    const auth = defaultEveAuth(ctx);
    const context = ctx.eve.clientContext;
    const model =
      context && typeof context === "object" && "model" in context ? context.model : undefined;
    if (!auth) return { auth };
    // Who "me" is, for "my tasks": the verified caller, never client input.
    const clientContext =
      context && typeof context === "object" && !Array.isArray(context)
        ? { ...(context as Record<string, unknown>) }
        : {};
    delete clientContext.currentUserId;
    const withUser = {
      clientContext: {
        ...clientContext,
        ...(auth.principalType === "user" && /^\d+$/.test(auth.principalId)
          ? { currentUserId: Number(auth.principalId) }
          : {}),
      } as unknown as ClientContextValue,
    };
    if (!isAgentModel(model)) return { auth, ...withUser };
    return { auth: { ...auth, attributes: { ...auth.attributes, model } }, ...withUser };
  },
});
