import type { TaskFormValues } from "@/lib/task-form-schema";

// ---------------------------------------------------------------------------
// Task form values → Tasks collection data
// ---------------------------------------------------------------------------
//
// Shared by the task dialog's Server Actions and the chatbot's route
// (/api/agent/tasks), so both save tasks the same way.

// yyyy-mm-dd → midnight UTC, as the clients dashboard stores dates.
export const toIso = (day: string) => new Date(`${day}T00:00:00.000Z`).toISOString();

export function toTaskData(input: TaskFormValues) {
  const recurring = input.frequency !== "none";
  return {
    name: input.name,
    description: input.description,
    client: input.clientId,
    priority: input.priority,
    dueDate: toIso(input.dueDate),
    assignees: input.assigneeIds,
    subtasks: input.subtasks,
    status: input.status,
    recurrence: {
      frequency: input.frequency,
      offer: recurring ? input.offerId : null,
      repeatUntil: recurring && input.repeatUntil ? toIso(input.repeatUntil) : null,
    },
  };
}
