# Clients table design

Approved 2026-12-11.

**Intent:** work with clients at `/dashboard/clients` the way the team works with tasks at `/dashboard/tasks`.

**Design**
- Full-height table replacing the card grid: header with New Client, count and reset, search, Status / Filters / Sort menus, sticky header and company column.
- Columns: company (logo), status (inline change), primary contact, services, team, region, checklist progress.
- Row click opens the existing quick view; the row menu has View details, Edit, Delete.
- Active and inactive both visible by default. Filters: service, region, team member (with "Me"). Sort: default, name, status, checklist progress. Column headings sort too, in all four tables: ascending, descending, then back to default; empty values stay last.
- Loading and empty states match Tasks. Text in English and Bulgarian.
- Remove the 100-client limit so search and counts cover everyone.

**Non-goals:** the public `/clients` page, database changes.

**Approaches**
- Separate client table matching the tasks table's styling, reusing its avatars and toolbar styles. **Picked.**
- Make the tasks table generic: rewrites a working 700-line component.
- Restyle the cards: no sorting or scanning.

**Extended the same day** to Leads, Consultations and Offers
- `table-shell.tsx` is the shared frame. `clients-table.tsx` serves Clients, Leads and Consultations (`src/lib/client-views.ts`); `offers-table.tsx` serves Offers. The card lists are gone.
- Leads and Consultations show Added, Email and Notes instead of Region and Checklist, and have no status filter (one status each).
- Offers: a row click opens the offer page. Only admins can change a status or see New Offer. No delete, because recurring tasks refer to offers.

## Bulk actions

Same model as the list view of Payload's admin, in all four tables: a checkbox per row, select all, then Edit (pick fields, set them on every selected record) or Delete.

- Select all covers the rows on screen; rows hidden by a search or filter are never changed.
- Records are saved one by one, so one that's refused doesn't undo the rest. Failed ones are named and stay selected.
- Clients, leads and consultations: any team member can bulk edit; only admins can bulk delete.
- Offers: admins only. An offer used by a recurring task can't be deleted, because the task requires it.
- No Publish/Unpublish: neither collection has drafts.

## SEO, Price list, Team and Media

The same table, extended the same day. The SEO overview keeps its cards: it has no list.

- **Redirects:** a row click edits the rule; the Active switch stays in the row. Bulk edit (status, type) and delete for admins and editors, as for a single rule.
- **Meta data:** one table for every page instead of a tab per collection; Type is a column and a filter. Meta title and description sort by length. No checkboxes: a shared title or description makes no sense.
- **Price list:** rates are typed in the row and stay drafts until Save changes. Admins can set one rate for several services.
- **Team:** admins can bulk edit role and status, and delete. Your own account is always refused; so is deleting someone who commented on a task (a comment needs its author).
- **Media:** a row click opens a preview with the downloads. Bulk action: Download. No delete, because the images are used across the public website.

## Team: full profile in the quick view and edit form

- No "Joined" column in the table; the date is in the quick view.
- Quick view: full bio, author page description and link (only with a published
  post), counts of blog posts, tasks, offers and task comments
  (`src/lib/team-activity.ts`), the posts themselves, clients by role, and
  documents for admins and editors only.
- Edit form (admins only): everything from Settings plus email, role, status and
  author page address. Job title, bio and author page description are edited in
  English and Bulgarian. Admins can't change their own role or status. Passwords
  and documents stay in /admin.
