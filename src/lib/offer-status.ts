// The Offers collection's `status` options, in pipeline order.
const OFFER_STATUSES = ["draft", "sent", "accepted", "declined"] as const;

type OfferStatus = (typeof OFFER_STATUSES)[number];

function isOfferStatus(value: unknown): value is OfferStatus {
  return (OFFER_STATUSES as readonly unknown[]).includes(value);
}

export { isOfferStatus, OFFER_STATUSES };
export type { OfferStatus };
