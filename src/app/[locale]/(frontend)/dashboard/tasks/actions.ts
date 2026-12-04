"use server";

import { revalidatePath } from "next/cache";
import { getPayload } from "payload";
import config from "@payload-config";
import { z } from "zod";

import { getDashboardUser } from "@/lib/dashboard-auth";
import { getDashboardTranslations } from "@/lib/dashboard-locale";
import { toIso, toTaskData } from "@/lib/task-data";
import { taskFormSchema, type TaskFormValues } from "@/lib/task-form-schema";
import { isTaskStatus, TASK_FREQUENCIES, TASK_PRIORITIES, TASK_STATUSES, type TaskStatus } from "@/lib/task-options";

// ---------------------------------------------------------------------------
// Task create / update / delete (Server Actions, Payload local API)
// ---------------------------------------------------------------------------
//
// Recurrence is handled by the Tasks collection's afterChange hook, so
// marking a task Done here (or in /admin) creates its next occurrence.

type TaskResult = { success: true; id: number } | { success: false; error: string };
type SimpleResult = { success: true } | { success: false; error: string };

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

// ---------------------------------------------------------------------------
// Partial update — the task details dialog saves one field at a time
// ---------------------------------------------------------------------------

const taskPatchSchema = z
  .object({
    name: z.string().trim().min(1),
    description: z.string().trim().min(1),
    priority: z.enum(TASK_PRIORITIES),
    status: z.enum(TASK_STATUSES),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    clientId: z.number().int().positive(),
    assigneeIds: z.array(z.number().int().positive()).min(1),
    // The whole checklist; rows keep their ids.
    subtasks: z
      .array(z.object({ id: z.string().min(1).max(64), title: z.string().trim().min(1).max(500), done: z.boolean() }))
      .max(200),
    frequency: z.enum(TASK_FREQUENCIES),
    offerId: z.number().int().positive().nullable(),
    // yyyy-mm-dd or ""
    repeatUntil: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]),
  })
  .partial()
  .strict();

type TaskPatch = z.infer<typeof taskPatchSchema>;

async function updateTaskFields(id: number, patch: TaskPatch): Promise<SimpleResult> {
  const t = await getDashboardTranslations("Tasks");
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }
  const parsed = taskPatchSchema.safeParse(patch);
  if (!parsed.success || Object.keys(parsed.data).length === 0) {
    return { success: false, error: t("errors.invalid") };
  }

  const { clientId, assigneeIds, dueDate, frequency, offerId, repeatUntil, ...rest } = parsed.data;
  // The recurring rule is saved as a whole (frequency, offer, repeat until).
  const recurring = frequency !== undefined && frequency !== "none";
  if (recurring && !offerId) return { success: false, error: t("errors.offer") };
  try {
    const payload = await getPayload({ config });
    await payload.update({
      collection: "tasks",
      id,
      data: {
        ...rest,
        ...(clientId !== undefined && { client: clientId }),
        ...(assigneeIds !== undefined && { assignees: assigneeIds }),
        ...(frequency !== undefined && {
          recurrence: {
            frequency,
            offer: recurring ? offerId : null,
            repeatUntil: recurring && repeatUntil ? toIso(repeatUntil) : null,
          },
        }),
        ...(dueDate !== undefined && { dueDate: toIso(dueDate) }),
      },
    });
    revalidatePath("/dashboard/tasks");
    return { success: true };
  } catch {
    return { success: false, error: t("errors.update") };
  }
}

export { createTask, updateTask, updateTaskFields, deleteTask, setTaskStatus };
export type { TaskPatch };
