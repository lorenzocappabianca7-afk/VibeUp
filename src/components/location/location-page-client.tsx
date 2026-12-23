"use client";

import { PlatformLocationSheet } from "@/components/location/platform-location-sheet";
import { useAppState } from "@/context/app-state-context";
import { getLocationById } from "@/lib/location";
import { PLATFORM_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";
import type { ManagedLocationListing } from "@/types/admin";
import { isManagedListingLive } from "@/types/admin";
import type { Location } from "@/types/location";
import { HomeTabLink } from "@/components/navigation/home-tab-link";

interface LocationPageClientProps {
  id: string;
  initialLocation: Location;
  initialQuoteContext?: {
    guestCount?: string;
    partyType?: string;
    dateFrom?: string;
    dateTo?: string;
    dates?: string;
    startTime?: string;
    endTime?: string;
    drinkMode?: string;
    drinks?: string;
    services?: string;
    title?: string;
    resume?: string;
  };
}

export function LocationPageClient({
  id,
  initialLocation,
  initialQuoteContext,
}: LocationPageClientProps) {
  const { managedListings } = useAppState();
  const managedLocation = managedListings.find(
    (listing): listing is ManagedLocationListing =>
      listing.category === "locali" &&
      isManagedListingLive(listing) &&
      listing.location.id === id,
  );
  const location =
    managedLocation?.location ?? initialLocation ?? getLocationById(id);

  if (!location) {
    return (
      <div
        className={cn(
          "mx-auto min-h-dvh bg-background px-4 pt-8",
          PLATFORM_SHELL_WIDTH_CLASS,
        )}
      >
        <div className="rounded-2xl border border-primary-black/10 p-6 text-center">
          <h1 className="text-xl font-bold text-primary-black">
            Location non trovata
          </h1>
          <p className="mt-2 text-sm text-primary-black/60">
            Questa pubblicazione non e&apos; disponibile o non e&apos; stata ancora pubblicata.
          </p>
          <HomeTabLink
            tab="home"
            className="mt-4 inline-flex rounded-2xl bg-brand-teal px-5 py-3 text-sm font-bold text-ink-inverse"
          >
            Torna a Scopri
          </HomeTabLink>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("mx-auto min-h-dvh bg-platform-bg", PLATFORM_SHELL_WIDTH_CLASS)}>
      <PlatformLocationSheet
        location={location}
        initialQuoteContext={initialQuoteContext}
      />
    </div>
  );
}
