export const SHOWCASE_LISTING_ID = "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a11";
export const SHOWCASE_LISTING_NAME = "Villa Aurora – Demo VibeUp";

export const SHOWCASE_FEDERICO_LISTING_ID = "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0b11";
export const SHOWCASE_FEDERICO_LISTING_NAME = "Villa Aurora – Demo VibeUp (Federico)";

export const SHOWCASE_REQUEST_IDS = [
  "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a31",
  "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a32",
  "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a33",
] as const;

export const SHOWCASE_BOOKING_ID = "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a41";

export interface ShowcaseVenue {
  listingId: string;
  listingName: string;
  requestIds: readonly [string, string, string];
  bookingId: string;
}

export const SHOWCASE_VENUES: ShowcaseVenue[] = [
  {
    listingId: SHOWCASE_LISTING_ID,
    listingName: SHOWCASE_LISTING_NAME,
    requestIds: SHOWCASE_REQUEST_IDS,
    bookingId: SHOWCASE_BOOKING_ID,
  },
  {
    listingId: SHOWCASE_FEDERICO_LISTING_ID,
    listingName: SHOWCASE_FEDERICO_LISTING_NAME,
    requestIds: [
      "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0b31",
      "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0b32",
      "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0b33",
    ],
    bookingId: "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0b41",
  },
];

export function showcaseVenueById(listingId: string) {
  return SHOWCASE_VENUES.find((venue) => venue.listingId === listingId) ?? null;
}

export function isShowcaseListing(listingId: string, name: string) {
  return SHOWCASE_VENUES.some(
    (venue) => venue.listingId === listingId && venue.listingName === name,
  );
}

export function isShowcaseListingId(listingId: string) {
  return SHOWCASE_VENUES.some((venue) => venue.listingId === listingId);
}

/** Fake venue contacts for demo showcases. Never use real third-party numbers. */
export const SHOWCASE_DEMO_CONTACTS = {
  phone: "000 000 0000",
  email: "demo@villa-aurora.example",
  address: "Via Demo 1, Torino",
} as const;
