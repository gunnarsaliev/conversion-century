"use server";

import { revalidatePath } from "next/cache";
import { getPayload } from "payload";
import config from "@payload-config";

import { getDashboardUser } from "@/lib/dashboard-auth";
import { getDashboardTranslations } from "@/lib/dashboard-locale";
import { taskFormSchema, type TaskFormValues } from "@/lib/task-form-schema";
import { isTaskStatus, type TaskStatus } from "@/lib/task-options";

// ---------------------------------------------------------------------------
// Task create / update / delete (Server Actions, Payload local API)
// ---------------------------------------------------------------------------
//
// Recurrence is handled by the Tasks collection's afterChange hook, so
// marking a task Done here (or in /admin) creates its next occurrence.

type TaskResult = { success: true; id: number } | { success: false; error: string };
type SimpleResult = { success: true } | { success: false; error: string };

// yyyy-mm-dd → midnight UTC, as the clients dashboard stores dates.
const toIso = (day: string) => new Date(`${day}T00:00:00.000Z`).toISOString();

function toTaskData(input: TaskFormValues) {
  const recurring = input.frequency !== "none";
  return {
    name: input.name,
    description: input.description,
    client: input.clientId,
    priority: input.priority,
    dueDate: toIso(input.dueDate),
    assignee: input.assigneeId,
    status: input.status,
    recurrence: {
      frequency: input.frequency,
      offer: recurring ? input.offerId : null,
      repeatUntil: recurring && input.repeatUntil ? toIso(input.repeatUntil) : null,
    },
  };
}

async function saveTask(input: TaskFormValues, id?: number): Promise<TaskResult> {
  const t = await getDashboardTranslations("Tasks");

  // Any signed-in team member (proxy.ts only checks that a cookie exists).
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }
  const parsed = taskFormSchema(t).safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? t("errors.invalid") };
  }

  try {
    const payload = await getPayload({ config });
    const data = toTaskData(parsed.data);
    const task =
      id === undefined
        ? await payload.create({ collection: "tasks", data })
        : await payload.update({ collection: "tasks", id, data });

    revalidatePath("/dashboard/tasks");
    return { success: true, id: task.id };
  } catch {
    return { success: false, error: t(id === undefined ? "errors.create" : "errors.update") };
  }
}

async function createTask(input: TaskFormValues): Promise<TaskResult> {
  return saveTask(input);
}

async function updateTask(id: number, input: TaskFormValues): Promise<TaskResult> {
  return saveTask(input, id);
}

async function deleteTask(id: number): Promise<SimpleResult> {
  const t = await getDashboardTranslations("Tasks");
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }

  try {
    const payload = await getPayload({ config });
    await payload.delete({ collection: "tasks", id });
    revalidatePath("/dashboard/tasks");
    return { success: true };
  } catch {
    return { success: false, error: t("errors.delete") };
  }
}

async function setTaskStatus(
  id: number,
  status: TaskStatus,
): Promise<{ success: true; status: TaskStatus } | { success: false; error: string }> {
  const t = await getDashboardTranslations("Tasks");
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }
  if (!isTaskStatus(status)) {
    return { success: false, error: t("errors.invalid") };
  }

  try {
    const payload = await getPayload({ config });
    await payload.update({ collection: "tasks", id, data: { status } });
    revalidatePath("/dashboard/tasks");
    return { success: true, status };
  } catch {
    return { success: false, error: t("errors.status") };
  }
}

export { createTask, updateTask, deleteTask, setTaskStatus };
