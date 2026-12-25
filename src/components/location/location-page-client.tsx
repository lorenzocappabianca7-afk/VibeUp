"use client";

import { PlatformLocationSheet } from "@/components/location/platform-location-sheet";
import { useAppState } from "@/context/app-state-context";
import { PLATFORM_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";
import type { ManagedLocationListing } from "@/types/admin";
import { isManagedListingLive } from "@/types/admin";
import type { Location } from "@/types/location";
import { HomeTabLink } from "@/components/navigation/home-tab-link";

interface LocationPageClientProps {
  id: string;
  initialLocation: Location;
  preview?: boolean;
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
  preview = false,
}: LocationPageClientProps) {
  const { managedListings } = useAppState();
  const managedLocation = managedListings.find(
    (listing): listing is ManagedLocationListing =>
      listing.category === "locali" &&
      (preview || isManagedListingLive(listing)) &&
      listing.location.id === id,
  );
  const location = managedLocation?.location ?? initialLocation;

  if (!location) {
    return (
      <div
        className={cn(
          "mx-auto min-h-dvh bg-background px-4 pt-8",
          PLATFORM_SHELL_WIDTH_CLASS,
        )}
      >
        <div className="rounded-[22px] border border-platform-border bg-platform-surface p-6 text-center">
          <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold text-platform-text">
            Location non trovata
          </h1>
          <p className="mt-2 text-[14px] text-platform-text-secondary">
            Questa pubblicazione non e&apos; disponibile o non e&apos; stata ancora pubblicata.
          </p>
          <HomeTabLink
            tab="home"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-platform-pink px-5 font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-platform-bg"
          >
            Torna alla Home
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
        preview={preview}
      />
    </div>
  );
}
