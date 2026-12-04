import { ImportantTasks } from "@/components/project-management/important-tasks";
import { requireDashboardUser } from "@/lib/dashboard-auth";
import { toPerson } from "@/lib/task-comments";
import { getTaskFormOptions, getTasks } from "@/lib/tasks";

import type { User } from "../../../../../../../payload-types";

export default async function ImportantTasksPage() {
  const user = await requireDashboardUser();
  const [tasks, options] = await Promise.all([getTasks(), getTaskFormOptions()]);

  return (
    <ImportantTasks
      issues={tasks}
      options={options}
      currentUser={user.collection === "users" ? toPerson(user as User) : null}
    />
  );
}
