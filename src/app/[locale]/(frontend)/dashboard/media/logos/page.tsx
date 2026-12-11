import { Suspense } from "react";
import { getPayload } from "payload";
import config from "@payload-config";

import { MediaTable } from "@/components/dashboard/media-table";
import { toMediaTableItem } from "@/lib/media-files";
import { requireDashboardUser } from "@/lib/dashboard-auth";

export default function MediaLogosPage() {
  return (
    <Suspense fallback={<MediaTable section="logos" items={[]} isLoading />}>
      <ClientLogos />
    </Suspense>
  );
}

async function ClientLogos() {
  await requireDashboardUser();
  const payload = await getPayload({ config });
  const clients = await payload.find({
    collection: "clients",
    where: { logo: { exists: true } },
    depth: 1,
    pagination: false,
    sort: "companyName",
    select: { companyName: true, logo: true },
  });

  // One row per file, also when several clients share a logo.
  const items = new Map<number, ReturnType<typeof toMediaTableItem>>();
  for (const { companyName, logo } of clients.docs) {
    if (!logo || typeof logo !== "object") continue;
    const names = [items.get(logo.id)?.title, companyName].filter(Boolean).join(", ");
    items.set(logo.id, toMediaTableItem(logo, names));
  }

  return <MediaTable section="logos" items={[...items.values()]} />;
}
