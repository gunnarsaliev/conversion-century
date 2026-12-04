// Task option values, shared by the Tasks collection, the dashboard form
// schema and the UI. Kept dependency-free so both server and client import it.

export const TASK_STATUSES = ['backlog', 'todo', 'in-progress', 'review', 'done'] as const
export const TASK_PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const
export const TASK_FREQUENCIES = ['none', 'weekly', 'monthly', 'quarterly', 'yearly'] as const

export type TaskStatus = (typeof TASK_STATUSES)[number]
export type TaskPriority = (typeof TASK_PRIORITIES)[number]
export type TaskFrequency = (typeof TASK_FREQUENCIES)[number]

export const isTaskStatus = (value: unknown): value is TaskStatus =>
  typeof value === 'string' && (TASK_STATUSES as readonly string[]).includes(value)

const MONTHS: Partial<Record<TaskFrequency, number>> = { monthly: 1, quarterly: 3, yearly: 12 }

// The next due date one period after `date`, in UTC. Month steps clamp to
// the month's last day (31 Jan + 1 month → 28/29 Feb).
export function addPeriod(date: Date, frequency: string): Date {
  const next = new Date(date)
  if (frequency === 'weekly') {
    next.setUTCDate(next.getUTCDate() + 7)
    return next
  }
  const months = MONTHS[frequency as TaskFrequency]
  if (!months) return next
  const day = next.getUTCDate()
  next.setUTCDate(1)
  next.setUTCMonth(next.getUTCMonth() + months)
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate()
  next.setUTCDate(Math.min(day, lastDay))
  return next
}
