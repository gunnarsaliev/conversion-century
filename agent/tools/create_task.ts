import { defineTool } from "eve/tools";
import { z } from "zod";

import { appUrl } from "../lib/app-url";

// Creates a task in the `tasks` collection, like the New task dialog at
// /dashboard/tasks. Every call waits for the user's approval in the chat;
// the task is then saved by the app (POST /api/agent/tasks) as the
// signed-in user, validated like the dialog. The dashboard shows the result
// as a card with a link to the task (TaskCreatedCard in ai-search-cards.tsx).

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const inputSchema = z.object({
  name: z.string().min(1).describe("Short task title."),
  description: z.string().min(1).describe("What needs to be done."),
  client: z.number().int().positive().describe("Id of the `clients` record the task is for."),
  clientName: z.string().describe("That client's company name, shown in the approval prompt."),
  priority: z.enum(["urgent", "high", "medium", "low"]),
  status: z
    .enum(["backlog", "todo", "in-progress", "review", "done"])
    .optional()
    .describe("Defaults to todo."),
  dueDate: day.describe("Due date, YYYY-MM-DD."),
  assignees: z
    .array(
      z.object({
        id: z.number().int().positive().describe("Id of a `users` record."),
        name: z.string().describe("That person's name, shown in the approval prompt."),
      }),
    )
    .min(1)
    .describe("Who does it: at least one team member."),
  subtasks: z.array(z.string().min(1)).max(50).optional().describe("Checklist items, if any."),
  recurrence: z
    .object({
      frequency: z.enum(["weekly", "monthly", "quarterly", "yearly"]),
      offer: z.number().int().positive().describe("Id of the accepted `offers` record it belongs to."),
      offerLabel: z.string().describe("How to name that offer in the approval prompt."),
      repeatUntil: day.optional().describe("Last date to repeat, YYYY-MM-DD; omit for no end."),
    })
    .optional()
    .describe("Only for a repeating task."),
});

type Input = z.infer<typeof inputSchema>;

// What the user approves: everything that will be saved.
const summary = (input: Input) =>
  [
    `Create this task for ${input.clientName}?`,
    `• ${input.name}`,
    `• ${input.description}`,
    `• Priority: ${input.priority} · Status: ${input.status ?? "todo"} · Due: ${input.dueDate}`,
    `• Assignees: ${input.assignees.map((person) => person.name).join(", ")}`,
    input.subtasks?.length ? `• Subtasks: ${input.subtasks.join("; ")}` : null,
    input.recurrence
      ? `• Repeats ${input.recurrence.frequency} (offer: ${input.recurrence.offerLabel})` +
        (input.recurrence.repeatUntil ? ` until ${input.recurrence.repeatUntil}` : "")
      : null,
  ]
    .filter((line) => line !== null)
    .join("\n");

export type CreatedTask = {
  id: number;
  name: string;
  client: string;
  priority: Input["priority"];
  status: NonNullable<Input["status"]>;
  dueDate: string;
  assignees: string[];
  subtasks: number;
  frequency: string | null;
};

type Output = CreatedTask | { error: string };

export default defineTool({
  description:
    "Create a task for a client. Call it only when the user asked to create a task and you " +
    "know its name, description, client, priority, due date and assignees; never guess a value " +
    "the user didn't give (ask instead). Look up the client with findClients and the people with " +
    "findUsers first; 'me' is the context's currentUserId. The user approves the task before it " +
    "is saved, so call it once with the complete task. Afterwards the chat shows it as a card.",
  inputSchema,
  label: {
    start: ({ name }) => `Create task “${name}”`,
  },
  approval: {
    // Any signed-in team member can create tasks (as in the Tasks
    // collection); every task is confirmed first.
    request: ({ session }) =>
      session.auth.current?.principalType === "user"
        ? "user-approval"
        : { type: "denied", reason: "Only signed-in team members can create tasks." },
    prompt: ({ input }) => summary(input),
  },
  async execute(input, ctx): Promise<Output> {
    const secret = process.env.AGENT_API_SECRET;
    if (!secret) return { error: "AGENT_API_SECRET is not set, so tasks can't be created." };

    const userId = Number(ctx.session.auth.current?.principalId);
    if (!Number.isInteger(userId)) return { error: "No signed-in user to create the task as." };

    const status = input.status ?? "todo";
    const response = await fetch(`${appUrl()}/api/agent/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Agent-Secret": secret },
      body: JSON.stringify({
        userId,
        task: {
          name: input.name,
          description: input.description,
          clientId: input.client,
          priority: input.priority,
          status,
          dueDate: input.dueDate,
          assigneeIds: input.assignees.map((person) => person.id),
          subtasks: (input.subtasks ?? []).map((title) => ({ title, done: false })),
          frequency: input.recurrence?.frequency ?? "none",
          offerId: input.recurrence?.offer ?? null,
          repeatUntil: input.recurrence?.repeatUntil ?? "",
        },
      }),
      signal: ctx.abortSignal,
    });

    const result = (await response.json().catch(() => null)) as
      | { success: true; id: number }
      | { success: false; error: string }
      | null;
    if (!result) return { error: `The task could not be saved (HTTP ${response.status}).` };
    if (!result.success) return { error: result.error };
    return {
      id: result.id,
      name: input.name,
      client: input.clientName,
      priority: input.priority,
      status,
      dueDate: input.dueDate,
      assignees: input.assignees.map((person) => person.name),
      subtasks: input.subtasks?.length ?? 0,
      frequency: input.recurrence?.frequency ?? null,
    };
  },
  toModelOutput(output) {
    return {
      type: "text",
      value:
        "error" in output
          ? `The task was NOT created: ${output.error}`
          : `Task #${output.id} "${output.name}" was created. The user now sees it as a card ` +
            "with a link to open it, so reply with one short line and don't repeat its details.",
    };
  },
});
