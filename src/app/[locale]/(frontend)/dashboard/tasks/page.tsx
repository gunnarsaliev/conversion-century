import { ProjectManagementIssueSpreadsheet1 } from "@/components/project-management/issue-spreadsheet-1";
import { requireDashboardUser } from "@/lib/dashboard-auth";
import { getTaskFormOptions, getTasks } from "@/lib/tasks";

export default async function TasksPage() {
  const user = await requireDashboardUser();
  const [tasks, options] = await Promise.all([getTasks(), getTaskFormOptions()]);

  return (
    <ProjectManagementIssueSpreadsheet1
      issues={tasks}
      options={options}
      currentUserId={user.collection === "users" ? user.id : null}
    />
  );
}
