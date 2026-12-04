import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { TaskPerson } from "@/lib/tasks";
import { cn } from "@/lib/utils";

// Overlapping avatars for a task's assignees; past `max`, a "+n" chip.
// With `showName`, a single assignee's name (or "A, B" / "A +2") follows.
export function AssigneeAvatars({
  people,
  max = 3,
  size = "size-6",
  showName = false,
  className,
}: {
  people: TaskPerson[];
  max?: number;
  size?: string;
  showName?: boolean;
  className?: string;
}) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  const label =
    people.length <= 2 ? people.map((person) => person.name).join(", ") : `${people[0]!.name} +${people.length - 1}`;

  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)} title={people.map((p) => p.name).join(", ")}>
      <span className="flex shrink-0 -space-x-1.5">
        {shown.map((person) => (
          <Avatar key={person.id} className={cn(size, "ring-2 ring-white dark:ring-background")}>
            {person.avatar ? <AvatarImage src={person.avatar} alt="" /> : null}
            <AvatarFallback className="text-[9px]">{person.initials}</AvatarFallback>
          </Avatar>
        ))}
        {extra > 0 ? (
          <span
            className={cn(
              size,
              "bg-muted text-muted-foreground flex items-center justify-center rounded-full text-[9px] font-medium ring-2 ring-white dark:ring-background",
            )}
          >
            +{extra}
          </span>
        ) : null}
      </span>
      {showName ? <span className="truncate">{label}</span> : null}
    </span>
  );
}
