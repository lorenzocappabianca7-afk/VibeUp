"use client";

import { PlatformPartyScreen } from "@/components/screens/platform-party-screen";
import { useRouter } from "next/navigation";

export function PlatformEventParty({ eventId }: { eventId: string }) {
  const router = useRouter();
  return (
    <PlatformPartyScreen
      focusId={eventId}
      onCreateEvent={() => router.push("/?tab=home")}
    />
  );
}
