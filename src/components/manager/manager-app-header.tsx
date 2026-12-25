"use client";

import { SafeImage } from "@/components/ui/safe-image";
import { useAppState } from "@/context/app-state-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { listingsForBusiness } from "@/lib/manager-listings";

export function useManagerVenue() {
  const { businessProfile, currentUser, managedListings } = useAppState();
  const listing = listingsForBusiness(managedListings, {
    email: currentUser.email,
    businessName: businessProfile?.businessName,
    userId: currentUser.id,
  }).sort((a, b) => a.location.name.localeCompare(b.location.name, "it"))[0];
  const isVenue = !businessProfile || businessProfile.category === "locale";
  const venueName =
    listing?.location.name ??
    businessProfile?.businessName ??
    currentUser.name ??
    "Il locale";
  const imageUrl = listing?.location.imageUrl ?? "";
  const listingId = listing?.id ?? listing?.location.id ?? "";
  return { listing, isVenue, venueName, imageUrl, listingId };
}

export function ManagerAppHeader() {
  const { isVenue, imageUrl } = useManagerVenue();
  const { setTab } = useTabNavigation();

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="font-[family-name:var(--font-brand)] text-[22px] font-extrabold tracking-[-0.5px] text-platform-text">
          <span className="text-platform-teal">V</span>ibe
          <span className="text-platform-pink">U</span>p
        </span>
        <span className="rounded-full border border-platform-teal-border bg-platform-teal-muted px-2 py-0.5 text-[11px] font-bold tracking-[0.5px] text-platform-teal">
          {isVenue ? "PER I LOCALI" : "PER I FORNITORI"}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setTab("profile")}
        aria-label="Il tuo locale e impostazioni"
        className="relative h-10 w-10 overflow-hidden rounded-[12px] border border-platform-border bg-platform-surface"
      >
        {imageUrl ? (
          <SafeImage src={imageUrl} alt="" fill className="object-cover" sizes="40px" />
        ) : null}
      </button>
    </div>
  );
}
