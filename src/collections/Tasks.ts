import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  CollectionBeforeDeleteHook,
  CollectionConfig,
} from 'payload'

import { addPeriod, TASK_FREQUENCIES, TASK_PRIORITIES, TASK_STATUSES } from '../lib/task-options'

// A unit of work for one client, managed at /dashboard/tasks. A task may
// repeat: with a frequency and an accepted offer, marking it Done creates the
// next occurrence (see createNextOccurrence). Internal, so nothing is localized.

const signedIn = ({ req: { user } }: { req: { user?: unknown } }) => Boolean(user)

const label = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).replace(/-/g, ' ')
const toOptions = (values: readonly string[]) => values.map((value) => ({ label: label(value), value }))

const relId = (value: unknown): number | null => {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) return (value as { id: number }).id
  return null
}

// Done ⇒ stamp completedAt; leaving Done clears it.
const stampCompletedAt: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  if (data.status === 'done' && originalDoc?.status !== 'done') {
    data.completedAt = new Date().toISOString()
  } else if (data.status && data.status !== 'done') {
    data.completedAt = null
  }
  return data
}

// When a recurring task becomes Done, create its next occurrence, as long as
// its offer is accepted and the next due date is within `repeatUntil`. The
// `previousTask` link makes this idempotent: un-doing and re-doing a task
// never creates a second copy.
const createNextOccurrence: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (doc.status !== 'done') return doc
  if (operation === 'update' && previousDoc?.status === 'done') return doc

  const frequency = doc.recurrence?.frequency
  const offerId = relId(doc.recurrence?.offer)
  if (!frequency || frequency === 'none' || !offerId || !doc.dueDate) return doc

  const offer = await req.payload
    .findByID({ collection: 'offers', id: offerId, depth: 0, select: { status: true }, req })
    .catch(() => null)
  if (offer?.status !== 'accepted') return doc

  const nextDue = addPeriod(new Date(doc.dueDate), frequency)
  if (doc.recurrence?.repeatUntil && nextDue > new Date(doc.recurrence.repeatUntil)) return doc

  const { totalDocs } = await req.payload.count({
    collection: 'tasks',
    where: { previousTask: { equals: doc.id } },
    req,
  })
  if (totalDocs > 0) return doc

  await req.payload.create({
    collection: 'tasks',
    data: {
      name: doc.name,
      description: doc.description,
      client: relId(doc.client)!,
      priority: doc.priority,
      // Same checklist, all unchecked.
      subtasks: (doc.subtasks ?? []).map((item: { title: string }) => ({ title: item.title, done: false })),
      assignees: (doc.assignees ?? []).map((user: unknown) => relId(user as number | { id: number })!),
      status: 'todo',
      dueDate: nextDue.toISOString(),
      recurrence: {
        frequency,
        offer: offerId,
        repeatUntil: doc.recurrence?.repeatUntil ?? null,
      },
      previousTask: doc.id,
    },
    req,
  })
  return doc
}

// A task's comments go with it (task-comments.task is required, so the
// database would otherwise refuse to delete a task that has comments).
const deleteComments: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({
    collection: 'task-comments',
    where: { task: { equals: id } },
    overrideAccess: true,
    req,
  })
}

export const Tasks: CollectionConfig = {
  slug: 'tasks',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'client', 'status', 'priority', 'dueDate', 'assignees'],
  },
  access: {
    // Team work: any signed-in team member may read and manage tasks.
    read: signedIn,
    create: signedIn,
    update: signedIn,
    delete: signedIn,
  },
  hooks: {
    beforeChange: [stampCompletedAt],
    afterChange: [createNextOccurrence],
    beforeDelete: [deleteComments],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'textarea', required: true },
    {
      name: 'client',
      label: 'Group (client)',
      type: 'relationship',
      relationTo: 'clients',
      required: true,
      index: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'priority',
          label: 'Priority / urgency',
          type: 'select',
          required: true,
          defaultValue: 'medium',
          options: toOptions(TASK_PRIORITIES),
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          defaultValue: 'todo',
          options: toOptions(TASK_STATUSES),
          index: true,
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'dueDate',
          type: 'date',
          required: true,
          admin: { date: { pickerAppearance: 'dayOnly' } },
        },
        {
          // One or more team members.
          name: 'assignees',
          type: 'relationship',
          relationTo: 'users',
          hasMany: true,
          required: true,
          minRows: 1,
        },
      ],
    },
    {
      // A checklist inside the task.
      name: 'subtasks',
      type: 'array',
      labels: { singular: 'Subtask', plural: 'Subtasks' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'title', type: 'text', required: true },
            { name: 'done', type: 'checkbox', defaultValue: false },
          ],
        },
      ],
    },
    {
      name: 'completedAt',
      type: 'date',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'recurrence',
      type: 'group',
      admin: {
        position: 'sidebar',
        description: 'When Done, the next occurrence is created while the offer is accepted.',
      },
      fields: [
        {
          name: 'frequency',
          type: 'select',
          defaultValue: 'none',
          options: toOptions(TASK_FREQUENCIES),
        },
        {
          name: 'offer',
          type: 'relationship',
          relationTo: 'offers',
          admin: { condition: (_, siblingData) => Boolean(siblingData?.frequency && siblingData.frequency !== 'none') },
          validate: (value: unknown, { siblingData }: { siblingData: { frequency?: string } }) =>
            siblingData?.frequency && siblingData.frequency !== 'none' && !value
              ? 'A recurring task must be tied to an offer.'
              : true,
        },
        {
          name: 'repeatUntil',
          type: 'date',
          admin: {
            date: { pickerAppearance: 'dayOnly' },
            condition: (_, siblingData) => Boolean(siblingData?.frequency && siblingData.frequency !== 'none'),
          },
        },
      ],
    },
    {
      name: 'previousTask',
      type: 'relationship',
      relationTo: 'tasks',
      index: true,
      admin: { readOnly: true, position: 'sidebar', description: 'The occurrence this task repeats.' },
    },
  ],
}
