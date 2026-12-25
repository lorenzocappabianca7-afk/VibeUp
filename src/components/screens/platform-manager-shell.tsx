"use client";

import { ManagerVenueMenu } from "@/components/manager/manager-venue-menu";
import { useManagerVenue } from "@/components/manager/manager-app-header";
import { PlatformManagerCalendarScreen } from "@/components/screens/platform-manager-calendar-screen";
import { PlatformManagerLocaleScreen } from "@/components/screens/platform-manager-locale-screen";
import { PlatformManagerProfileScreen } from "@/components/screens/platform-manager-profile-screen";
import { PlatformManagerRequestsScreen } from "@/components/screens/platform-manager-requests-screen";
import { useAppState } from "@/context/app-state-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { writePreferredAppView } from "@/lib/admin-access";
import { useEffect, useState } from "react";

function useWideManagerLayout() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const apply = () => setWide(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return wide;
}

export function PlatformManagerShell() {
  const wide = useWideManagerLayout();
  const { activeTab, setTab } = useTabNavigation();
  const { updateCurrentUser } = useAppState();
  const { imageUrl, isVenue, venueName } = useManagerVenue();
  const [venueOpen, setVenueOpen] = useState(false);

  function switchToGuestView() {
    writePreferredAppView("consumer");
    updateCurrentUser({ accountType: "consumer" });
    setTab("home");
  }

  if (wide) {
    return (
      <div className="flex flex-col gap-4 pb-8 text-platform-text">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-[family-name:var(--font-brand)] text-[22px] font-extrabold tracking-[-0.5px] text-platform-text">
              <span className="text-platform-teal">V</span>ibe
              <span className="text-platform-pink">U</span>p
            </span>
            <span className="rounded-full border border-platform-teal-border bg-platform-teal-muted px-2 py-0.5 text-[11px] font-bold tracking-[0.5px] text-platform-teal">
              {isVenue ? "PER I LOCALI" : "PER I FORNITORI"}
            </span>
            <span className="truncate text-[14px] text-platform-text-secondary">
              {venueName}
            </span>
          </div>
          <ManagerVenueMenu
            imageUrl={imageUrl}
            onVenueData={() => setVenueOpen(true)}
            onCalendarConnect={() => {
              setVenueOpen(false);
              window.dispatchEvent(new Event("vibeup-open-calendar-connect"));
            }}
            onSwitchToGuestView={switchToGuestView}
          />
        </div>
        {venueOpen ? (
          <PlatformManagerProfileScreen
            embedded
            onBack={() => setVenueOpen(false)}
          />
        ) : (
          <div className="grid min-h-[70dvh] grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-5">
            <div className="min-w-0 overflow-y-auto">
              <PlatformManagerRequestsScreen embedded />
            </div>
            <div className="min-w-0 overflow-y-auto">
              <PlatformManagerCalendarScreen embedded />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === "calendar") {
    return <PlatformManagerCalendarScreen />;
  }
  if (activeTab === "profile") {
    return <PlatformManagerLocaleScreen />;
  }
  return <PlatformManagerRequestsScreen />;
}
