import { ImportantTasksSkeleton } from "@/components/project-management/tasks-skeletons";

// Only the task list (and its count) loads; the header is real.
export default function Loading() {
  return <ImportantTasksSkeleton />;
}
