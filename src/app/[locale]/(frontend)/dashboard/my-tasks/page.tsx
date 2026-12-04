import { ProjectManagementIssueSpreadsheet1 } from "@/components/project-management/issue-spreadsheet-1";
import { requireDashboardUser } from "@/lib/dashboard-auth";
import { toPerson } from "@/lib/task-comments";
import { getTaskFormOptions, getTasks } from "@/lib/tasks";

import type { User } from "../../../../../../payload-types";

// My tasks: the Tasks spreadsheet with only the tasks assigned to the
// signed-in team member. Everything else (dialog, filters, new task) is the
// same as /dashboard/tasks; ?task=<id> opens that task.
const parseTaskId = (value: string | string[] | undefined) => {
  const id = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export default async function MyTasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireDashboardUser();
  const [tasks, options, { task }] = await Promise.all([getTasks(), getTaskFormOptions(), searchParams]);
  const isTeamMember = user.collection === "users";
  const mine = isTeamMember ? tasks.filter((item) => item.assignees.some((person) => person.id === user.id)) : [];

  return (
    <ProjectManagementIssueSpreadsheet1
      view="mine"
      issues={mine}
      options={options}
      currentUserId={isTeamMember ? user.id : null}
      currentUser={isTeamMember ? toPerson(user as User) : null}
      initialTaskId={parseTaskId(task)}
    />
  );
}
