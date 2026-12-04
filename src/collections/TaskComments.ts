import type { Access, CollectionConfig } from 'payload'

import { isAdmin } from '../lib/roles'

// Comments on a task, shown in the task details dialog at /dashboard/tasks.
// Anyone signed in may read and add comments; only the author or an admin
// may edit or delete one. Reactions are one emoji per user per comment.

const signedIn: Access = ({ req: { user } }) => Boolean(user)

const authorOrAdmin: Access = ({ req: { user } }) => {
  if (!user) return false
  const userId = user.id
  if (isAdmin(user)) return true
  return { author: { equals: userId } }
}

export const TaskComments: CollectionConfig = {
  slug: 'task-comments',
  labels: { singular: 'Task comment', plural: 'Task comments' },
  admin: {
    useAsTitle: 'body',
    defaultColumns: ['body', 'task', 'author', 'createdAt'],
  },
  access: {
    read: signedIn,
    create: signedIn,
    update: authorOrAdmin,
    delete: authorOrAdmin,
  },
  fields: [
    {
      name: 'task',
      type: 'relationship',
      relationTo: 'tasks',
      required: true,
      index: true,
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      // The signed-in user writing the comment.
      defaultValue: ({ user }) => user?.id,
    },
    { name: 'body', type: 'textarea', required: true },
    {
      name: 'reactions',
      type: 'array',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'emoji', type: 'text', required: true },
            { name: 'user', type: 'relationship', relationTo: 'users', required: true },
          ],
        },
      ],
    },
  ],
}
