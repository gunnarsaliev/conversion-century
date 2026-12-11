import { Suspense } from "react";
import { getPayload } from "payload";
import config from "@payload-config";

import { MediaTable } from "@/components/dashboard/media-table";
import { toMediaTableItem } from "@/lib/media-files";
import { requireDashboardUser } from "@/lib/dashboard-auth";

// A Suspense boundary here rather than a loading.tsx, which would also cover
// /dashboard/media/logos with the wrong tab selected.
export default function MediaPage() {
  return (
    <Suspense fallback={<MediaTable section="all" items={[]} isLoading />}>
      <AllMedia />
    </Suspense>
  );
}

async function AllMedia() {
  await requireDashboardUser();
  const payload = await getPayload({ config });
  const media = await payload.find({
    collection: "media",
    depth: 0,
    // All of them: the table searches, filters and counts client-side.
    pagination: false,
    sort: "-createdAt",
  });

  return <MediaTable section="all" items={media.docs.map((doc) => toMediaTableItem(doc))} />;
}
