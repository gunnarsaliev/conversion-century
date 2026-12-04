import { revalidatePath } from "next/cache";
import { getPayload } from "payload";
import config from "@payload-config";

import { agentSecretMatches } from "@/lib/agent-secret";
import { getDashboardTranslations } from "@/lib/dashboard-locale";
import { toTaskData } from "@/lib/task-data";
import { taskFormSchema } from "@/lib/task-form-schema";

// ---------------------------------------------------------------------------
// POST /api/agent/tasks — the dashboard chatbot creates a task
// ---------------------------------------------------------------------------
//
// Called by the eve agent's `create_task` tool (agent/tools/create_task.ts)
// after the user approved the task in the chat. Like /api/agent/offers it
// authenticates with the shared AGENT_API_SECRET and names the signed-in
// user it acts for. The task is validated with the task dialog's schema and
// saved as that user (overrideAccess: false), so the Tasks collection's
// rules and hooks apply exactly as in the dialog.

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export async function POST(request: Request) {
  if (!agentSecretMatches(request.headers.get("x-agent-secret"))) {
    return Response.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const userId = isRecord(body) ? Number(body.userId) : NaN;
  const task = isRecord(body) && isRecord(body.task) ? body.task : null;
  if (!Number.isInteger(userId) || userId <= 0 || !task) {
    return Response.json({ success: false, error: "Invalid request" }, { status: 400 });
  }

  const payload = await getPayload({ config });
  const user = await payload.findByID({ collection: "users", id: userId, depth: 0 }).catch(() => null);
  if (!user) {
    return Response.json({ success: false, error: "Unknown user" }, { status: 403 });
  }

  const t = await getDashboardTranslations("Tasks");
  const parsed = taskFormSchema(t).safeParse({
    status: "todo",
    frequency: "none",
    offerId: null,
    repeatUntil: "",
    subtasks: [],
    ...task,
  });
  if (!parsed.success) {
    return Response.json(
      { success: false, error: parsed.error.issues[0]?.message ?? t("errors.invalid") },
      { status: 422 },
    );
  }

  try {
    const created = await payload.create({
      collection: "tasks",
      data: toTaskData(parsed.data),
      user: { ...user, collection: "users" },
      overrideAccess: false,
    });
    revalidatePath("/dashboard/tasks");
    revalidatePath("/dashboard/my-tasks");
    return Response.json({ success: true, id: created.id }, { status: 201 });
  } catch (error) {
    return Response.json(
      { success: false, error: error instanceof Error ? error.message : t("errors.create") },
      { status: 422 },
    );
  }
}
