import { Suspense } from "react";

import { OffersTable } from "@/components/dashboard/offers-table";
import { requireDashboardUser } from "@/lib/dashboard-auth";
import { getClientFormOptions } from "@/lib/client-form-options";
import { getOffers } from "@/lib/offers";
import { isAdmin } from "@/lib/roles";

// A Suspense boundary here rather than a loading.tsx, which would also show
// the table skeleton while /dashboard/offers/new loads.
export default function OffersPage() {
  return (
    <Suspense fallback={<OffersTable offers={[]} isLoading />}>
      <Offers />
    </Suspense>
  );
}

async function Offers() {
  const user = await requireDashboardUser();
  const canManage = isAdmin(user);
  const [offers, options] = await Promise.all([getOffers(), canManage ? getClientFormOptions() : null]);

  return (
    <OffersTable
      offers={offers}
      users={options?.users}
      currentUserId={user.collection === "users" ? user.id : null}
      canManage={canManage}
    />
  );
}
