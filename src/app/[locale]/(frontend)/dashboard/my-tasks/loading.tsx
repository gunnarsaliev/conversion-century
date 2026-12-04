import { TasksSpreadsheetSkeleton } from "@/components/project-management/tasks-skeletons";

// Only the task rows (and their count) load; the header and toolbar are real.
export default function Loading() {
  return <TasksSpreadsheetSkeleton view="mine" />;
}
