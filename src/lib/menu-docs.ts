// The CMS docs the navbar and footer link to, by document id, in menu order.
// Links and names come from the CMS at render time (menuLinks in
// src/utilities/findByLocalizedSlug.ts); drafts and docs not translated into
// the current locale are left out. `key` picks the navbar icon (and, for
// services, the mobile-menu description in the `Navbar` messages).
export const MENU_DOCS = {
  services: [
    { key: "ongoingSeoManagement", id: 2 },
    { key: "aiSearchOptimization", id: 1 },
    { key: "seoAudit", id: 3 },
    { key: "internationalSeo", id: 4 },
    { key: "localSeo", id: 5 },
    { key: "technicalSeo", id: 6 },
    { key: "contentStrategy", id: 7 },
    { key: "linkBuilding", id: 8 },
    { key: "organicSearchTraining", id: 9 },
  ],
  solutions: [
    { key: "growOrganicRevenue", id: 1 },
    { key: "enterNewMarkets", id: 2 },
    { key: "recoverLostTraffic", id: 6 },
    { key: "migrateWithoutLosingSeo", id: 5 },
    { key: "improveVisibilityInAi", id: 4 },
    { key: "outsourcedSeoDepartment", id: 3 },
    { key: "reduceAdDependence", id: 7 },
    { key: "launchSeoReadyWebsite", id: 8 },
  ],
  industries: [
    { key: "b2b", id: 1 },
    { key: "ecommerce", id: 2 },
    { key: "professionalServices", id: 3 },
    { key: "financialSector", id: 4 },
    { key: "realEstate", id: 5 },
    { key: "healthcare", id: 6 },
  ],
} as const;
