"use client";

import { ManagerAppHeader, useManagerVenue } from "@/components/manager/manager-app-header";
import { PlatformButton } from "@/components/platform/button";
import { PlatformManagerProfileScreen } from "@/components/screens/platform-manager-profile-screen";
import { useAppState } from "@/context/app-state-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { writePreferredAppView } from "@/lib/admin-access";
import { useState } from "react";

export function PlatformManagerLocaleScreen() {
  const { venueName } = useManagerVenue();
  const { switchAccount, updateCurrentUser } = useAppState();
  const { setTab } = useTabNavigation();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <PlatformManagerProfileScreen
        embedded
        onBack={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 px-1 pb-8 text-platform-text">
      <ManagerAppHeader />
      <div className="flex flex-col gap-0.5">
        <p className="text-[14px] text-platform-text-secondary">{venueName}</p>
        <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
          Locale
        </h1>
      </div>
      <PlatformButton
        variant="secondary"
        className="h-12 w-full justify-start px-4"
        onClick={() => setEditing(true)}
      >
        Dati del locale
      </PlatformButton>
      <PlatformButton
        variant="secondary"
        className="h-12 w-full justify-start px-4"
        onClick={() => {
          setTab("calendar");
          window.setTimeout(() => {
            window.dispatchEvent(new Event("vibeup-open-calendar-connect"));
          }, 50);
        }}
      >
        Collegamento calendario
      </PlatformButton>
      <PlatformButton
        variant="secondary"
        className="h-12 w-full justify-start px-4"
        onClick={() => {
          writePreferredAppView("consumer");
          updateCurrentUser({ accountType: "consumer" });
          setTab("home");
        }}
      >
        Passa alla vista ragazzi
      </PlatformButton>
      <PlatformButton
        variant="secondary"
        className="h-12 w-full justify-start px-4 text-platform-text-secondary"
        onClick={() => switchAccount("account-guest")}
      >
        Esci
      </PlatformButton>
    </div>
  );
}
