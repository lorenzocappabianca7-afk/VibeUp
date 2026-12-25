import type {
  ManagedListing,
  ManagedLocationListing,
} from "@/types/admin";

export function isManagedLocationListing(
  listing: ManagedListing,
): listing is ManagedLocationListing {
  return listing.category === "locali";
}

export function listingBelongsToBusiness(
  listing: ManagedLocationListing,
  params: {
    email?: string | null;
    businessName?: string | null;
    userId?: string | null;
  },
): boolean {
  const email = params.email?.trim().toLowerCase() ?? "";
  const businessName = params.businessName?.trim().toLowerCase() ?? "";
  const userId = params.userId?.trim() ?? "";

  if (userId && listing.ownerId === userId) {
    return true;
  }

  if (email && listing.submitterEmail?.trim().toLowerCase() === email) {
    return true;
  }

  if (email && listing.ownerEmail?.trim().toLowerCase() === email) {
    return true;
  }

  const venueName = listing.location.name.trim().toLowerCase();
  if (businessName && venueName === businessName) {
    return true;
  }
  if (businessName && venueName.includes(businessName)) {
    return true;
  }

  return false;
}

export function listingsForBusiness(
  listings: readonly ManagedListing[],
  params: {
    email?: string | null;
    businessName?: string | null;
    userId?: string | null;
  },
): ManagedLocationListing[] {
  return listings.filter(
    (listing): listing is ManagedLocationListing =>
      isManagedLocationListing(listing) &&
      listingBelongsToBusiness(listing, params),
  );
}
