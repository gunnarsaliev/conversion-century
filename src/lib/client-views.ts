import type { ClientStatus } from "@/lib/client-status";

// The dashboard's client list pages. All three show Clients records in the
// same table (components/dashboard/clients-table), split by status.
type ClientView = "clients" | "leads" | "consultations";

const CLIENT_VIEWS: Record<
  ClientView,
  {
    // Dashboard messages with the page's title, description, `new` and `table`.
    namespace: "Clients" | "Leads" | "Consultations";
    statuses: ClientStatus[];
    // Preselected when creating a record from the page, so it shows up there.
    newStatus: ClientStatus;
  }
> = {
  clients: { namespace: "Clients", statuses: ["active", "inactive"], newStatus: "active" },
  leads: { namespace: "Leads", statuses: ["lead"], newStatus: "lead" },
  consultations: { namespace: "Consultations", statuses: ["consultation"], newStatus: "consultation" },
};

export { CLIENT_VIEWS };
export type { ClientView };
