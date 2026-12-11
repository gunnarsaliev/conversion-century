import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPayload } from "payload";
import config from "@payload-config";

import { RedirectManager } from "@/components/dashboard/redirect-manager";
import { requireDashboardUser } from "@/lib/dashboard-auth";
import { isAdminOrEditor } from "@/lib/roles";
import { SITE_URL } from "@/lib/seo/site";

// ---------------------------------------------------------------------------
// SEO → Redirects
// ---------------------------------------------------------------------------
//
// The `redirects` collection as an editable table (components/dashboard/
// redirect-manager, saved through ./actions). src/proxy.ts applies the
// enabled rules. Admins and editors only.
export default function RedirectsPage() {
  const siteHost = new URL(SITE_URL).host;
  return (
    <Suspense fallback={<RedirectManager siteHost={siteHost} redirects={[]} isLoading />}>
      <Redirects siteHost={siteHost} />
    </Suspense>
  );
}

async function Redirects({ siteHost }: { siteHost: string }) {
  const user = await requireDashboardUser();
  if (!isAdminOrEditor(user)) notFound();

  const payload = await getPayload({ config });

  const { docs } = await payload.find({
    collection: "redirects",
    depth: 0,
    pagination: false,
    sort: "from",
  });

  return (
    <RedirectManager
      siteHost={siteHost}
      redirects={docs.map(({ id, from, to, statusCode, enabled }) => ({
        id,
        from,
        to,
        statusCode: statusCode ?? "301",
        enabled: enabled ?? true,
      }))}
    />
  );
}
