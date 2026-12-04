import { cache } from "react";
import { getPayload } from "payload";
import config from "@payload-config";

import type { Client, Media, Offer, Task, User } from "../../payload-types";
import { getClientFormOptions } from "@/lib/client-form-options";
import type { TaskFrequency, TaskPriority, TaskStatus } from "@/lib/task-options";

// ---------------------------------------------------------------------------
// Tasks for /dashboard/tasks — flat list items and form options
// ---------------------------------------------------------------------------

type TaskPerson = { id: number; name: string; initials: string; avatar: string | null };

type TaskSubtask = { id: string; title: string; done: boolean };

type TaskListItem = {
  id: number;
  name: string;
  description: string;
  client: { id: number; name: string } | null;
  priority: TaskPriority;
  status: TaskStatus;
  // yyyy-mm-dd
  dueDate: string;
  // At least one; empty only if every assignee's user was deleted.
  assignees: TaskPerson[];
  subtasks: TaskSubtask[];
  recurrence: {
    frequency: Exclude<TaskFrequency, "none">;
    offer: { id: number; label: string } | null;
    // yyyy-mm-dd or ""
    repeatUntil: string;
  } | null;
  isRepeat: boolean;
};

type TaskFormOptions = {
  clients: { id: number; name: string }[];
  users: { id: number; name: string }[];
  offers: { id: number; label: string; clientId: number | null }[];
};

const personName = (user: Pick<User, "firstName" | "lastName" | "email">) =>
  [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;

const initialsOf = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

// Same 12h shift as toDateInputValue: keep the calendar day for dates saved
// at local midnight (admin UI) or UTC midnight (dashboard).
const toDay = (iso: string | null | undefined) =>
  iso ? new Date(new Date(iso).getTime() + 12 * 60 * 60 * 1000).toISOString().slice(0, 10) : "";

const offerLabel = (offer: Pick<Offer, "id" | "client">) => {
  const company =
    offer.client && typeof offer.client === "object" ? offer.client.companyName : null;
  return company ? `#${offer.id} · ${company}` : `#${offer.id}`;
};

function toListItem(task: Task): TaskListItem {
  const client = typeof task.client === "object" ? (task.client as Client) : null;
  const assignees = (task.assignees ?? [])
    .filter((user): user is User => typeof user === "object" && user !== null)
    .map((user) => {
      const name = personName(user);
      const avatar =
        user.profileImage && typeof user.profileImage === "object"
          ? ((user.profileImage as Media).url ?? null)
          : null;
      return { id: user.id, name, initials: initialsOf(name), avatar };
    });
  const frequency = task.recurrence?.frequency;
  const offer = task.recurrence?.offer;

  return {
    id: task.id,
    name: task.name,
    description: task.description,
    client: client ? { id: client.id, name: client.companyName } : null,
    priority: task.priority,
    status: task.status,
    dueDate: toDay(task.dueDate),
    assignees,
    subtasks: (task.subtasks ?? []).map((item, index) => ({
      id: item.id ?? `row-${index}`,
      title: item.title,
      done: Boolean(item.done),
    })),
    recurrence:
      frequency && frequency !== "none"
        ? {
            frequency,
            offer:
              offer && typeof offer === "object"
                ? { id: offer.id, label: offerLabel(offer) }
                : typeof offer === "number"
                  ? { id: offer, label: `#${offer}` }
                  : null,
            repeatUntil: toDay(task.recurrence?.repeatUntil),
          }
        : null,
    isRepeat: Boolean(task.previousTask),
  };
}

// Every task, soonest due first. depth 2 so the assignee's avatar and the
// offer's client name are populated.
const getTasks = cache(async (): Promise<TaskListItem[]> => {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "tasks",
    sort: "dueDate",
    depth: 2,
    limit: 1000,
    pagination: false,
  });
  return docs.map(toListItem);
});

// Clients, team members and offers for the task drawer's pickers.
const getTaskFormOptions = cache(async (): Promise<TaskFormOptions> => {
  const payload = await getPayload({ config });
  const [clients, offers, { users }] = await Promise.all([
    payload.find({
      collection: "clients",
      depth: 0,
      sort: "companyName",
      pagination: false,
      select: { companyName: true },
    }),
    payload.find({
      collection: "offers",
      depth: 1,
      sort: "-date",
      pagination: false,
      select: { client: true, status: true },
    }),
    getClientFormOptions(),
  ]);

  return {
    clients: clients.docs.map((client) => ({ id: client.id, name: client.companyName })),
    users,
    // Accepted offers only: a rule tied to any other offer would never repeat.
    offers: offers.docs
      .filter((offer) => offer.status === "accepted")
      .map((offer) => ({
        id: offer.id,
        label: offerLabel(offer),
        clientId:
          typeof offer.client === "object" ? (offer.client?.id ?? null) : (offer.client ?? null),
      })),
  };
});

export { getTasks, getTaskFormOptions };
export type { TaskFormOptions, TaskListItem, TaskPerson, TaskSubtask };
