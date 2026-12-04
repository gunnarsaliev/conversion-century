import { ProjectManagementIssueSpreadsheet1 } from "@/components/project-management/issue-spreadsheet-1";
import { requireDashboardUser } from "@/lib/dashboard-auth";
import { toPerson } from "@/lib/task-comments";
import { getTaskFormOptions, getTasks } from "@/lib/tasks";

import type { User } from "../../../../../../payload-types";

// ?task=<id> opens that task's details dialog (comment links use it).
const parseTaskId = (value: string | string[] | undefined) => {
  const id = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireDashboardUser();
  const [tasks, options, { task }] = await Promise.all([getTasks(), getTaskFormOptions(), searchParams]);
  const isTeamMember = user.collection === "users";

  return (
    <ProjectManagementIssueSpreadsheet1
      issues={tasks}
      options={options}
      currentUserId={isTeamMember ? user.id : null}
      currentUser={isTeamMember ? toPerson(user as User) : null}
      initialTaskId={parseTaskId(task)}
    />
  );
}
