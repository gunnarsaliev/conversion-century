import { z } from "zod";

import { TASK_FREQUENCIES, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/task-options";

// ---------------------------------------------------------------------------
// Task form schema — shared by the dashboard drawer and its Server Actions
// ---------------------------------------------------------------------------

const requiredId = (message: string) =>
  z.number({ error: message }).int().positive(message);

const taskFormSchema = (t: (key: string) => string) =>
  z
    .object({
      name: z.string().trim().min(1, t("errors.name")),
      description: z.string().trim().min(1, t("errors.description")),
      clientId: requiredId(t("errors.client")),
      priority: z.enum(TASK_PRIORITIES),
      // yyyy-mm-dd from <input type="date">
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t("errors.dueDate")),
      assigneeId: requiredId(t("errors.assignee")),
      status: z.enum(TASK_STATUSES),
      frequency: z.enum(TASK_FREQUENCIES),
      offerId: z.number().int().positive().nullable(),
      // yyyy-mm-dd or ""
      repeatUntil: z.string(),
    })
    .superRefine((value, ctx) => {
      if (value.frequency !== "none" && !value.offerId) {
        ctx.addIssue({ code: "custom", path: ["offerId"], message: t("errors.offer") });
      }
      if (value.frequency !== "none" && value.repeatUntil && value.repeatUntil < value.dueDate) {
        ctx.addIssue({ code: "custom", path: ["repeatUntil"], message: t("errors.repeatUntil") });
      }
    });

type TaskFormValues = z.infer<ReturnType<typeof taskFormSchema>>;

// Unset ids are 0 so the inputs stay controlled; the schema rejects them.
const emptyTaskFormValues: TaskFormValues = {
  name: "",
  description: "",
  clientId: 0,
  priority: "medium",
  dueDate: "",
  assigneeId: 0,
  status: "todo",
  frequency: "none",
  offerId: null,
  repeatUntil: "",
};

export { emptyTaskFormValues, taskFormSchema };
export type { TaskFormValues };
