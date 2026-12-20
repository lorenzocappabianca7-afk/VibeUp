"use client";

import { useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useDemoLanguage } from "@/context/demo-language-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import {
  DEMO_EVENT_END_TIME,
  DEMO_EVENT_START_TIME,
  quoteForDemoLocation,
  resolveDemoCatalogLocation,
  demoFallbackEventDate,
} from "@/lib/demo/book";
import { scrollDemoPageToTop } from "@/lib/demo/scroll-top";
import { markDemoStep } from "@/lib/demo/steps";
import { DEMO_PRIMARY_BUTTON } from "@/lib/demo/buttons";
import {
  demoVendorHref,
  nextDemoVendorKind,
  recordIncludedDemoVendors,
  startDemoVendorFlow,
} from "@/lib/demo/vendor-picks";
import { APP_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";
import type { AvailabilityEventPayload } from "@/types/availability-request";
import type { DemoChosenLocation } from "@/types/demo";
import { EXPLORE_GUEST_MIN } from "@/types/location";
import { Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function useDemoAvailabilityTarget(): DemoChosenLocation | null {
  const { isDemoMode, session, selectedLocations, bookingConfirmed, bookedLocation } =
    useDemoMode();
  if (
    !isDemoMode ||
    !session ||
    session.completed ||
    bookingConfirmed ||
    bookedLocation
  ) {
    return null;
  }
  return selectedLocations.at(-1) ?? null;
}

export function DemoAvailabilityBar({
  location,
}: {
  location: DemoChosenLocation;
}) {
  const { t } = useDemoLanguage();
  const { criteria } = usePartyCriteria();
  const { managedListings } = useAppState();
  const { sendAvailabilityRequest } = useAvailabilityRequests();
  const { session, setDemoBookedLocation, markDemoBookingConfirmed } = useDemoMode();
  const { setTab } = useTabNavigation();
  const router = useRouter();
  const [phase, setPhase] = useState<"idle" | "sending" | "accepted">("idle");
  const [error, setError] = useState("");

  const chosenDate = criteria.dates[0] ?? criteria.dateFrom ?? "";

  useEffect(() => {
    router.prefetch("/demo/dj");
    router.prefetch("/demo/photographer");
    router.prefetch("/demo?tab=events");
    void import("@/components/demo/demo-vendor-pick-screen");
    void import("@/components/screens/my-events-screen");
  }, [router]);

  async function handleSend() {
    if (phase !== "idle") return;
    setPhase("sending");
    setError("");
    await new Promise((resolve) => window.setTimeout(resolve, 600));

    const catalog = resolveDemoCatalogLocation(location.id, managedListings);
    const eventDate = chosenDate || demoFallbackEventDate();
    const guestCount = criteria.guestCount ?? EXPLORE_GUEST_MIN;
    const quote = quoteForDemoLocation(catalog, eventDate, guestCount);
    const eventPayload: AvailabilityEventPayload = {
      title: `Festa da ${location.name}`,
      description: "Preventivo richiesto dalla demo.",
      date: eventDate,
      time: DEMO_EVENT_START_TIME,
      endTime: DEMO_EVENT_END_TIME,
      locationId: location.id,
      locationName: location.name,
      city: catalog?.city ?? "",
      guestCount,
      services: [
        {
          id: "draft-location",
          category: "location",
          name: "Location",
          providerName: location.name,
          status: "confirmed",
          amountPaid: quote.locationCost,
        },
      ],
      totalCost: quote.total,
      depositAmount: quote.depositAmount,
    };

    const result = await sendAvailabilityRequest({
      locationId: location.id,
      locationName: location.name,
      eventPayload,
    });
    if (!result.ok) {
      setError(result.error);
      setPhase("idle");
      return;
    }
    markDemoStep("request");
    setPhase("accepted");
  }

  async function continueAfterInterest() {
    try {
      await setDemoBookedLocation(location);
    } catch {
      // The local event already exists.
    }
    if (session) {
      startDemoVendorFlow(session.id);
      recordIncludedDemoVendors(session.id, location, managedListings);
      const next = nextDemoVendorKind(session.id, location, managedListings);
      if (next) {
        scrollDemoPageToTop();
        router.push(demoVendorHref(next));
        return;
      }
    }
    try {
      await markDemoBookingConfirmed();
    } catch {
      // Continua on Eventi still needs the flag when the table write fails.
    }
    scrollDemoPageToTop();
    setTab("events");
  }

  useEffect(() => {
    if (phase !== "accepted") return;
    const timer = window.setTimeout(() => {
      void continueAfterInterest();
    }, 1500);
    return () => window.clearTimeout(timer);
    // continueAfterInterest closes over the current location and session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const sheet =
    phase === "accepted" && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 px-6">
            <p className="flex items-center gap-2 rounded-2xl bg-[#1A1C21] px-4 py-4 text-center text-sm font-semibold text-[#F5F5F7]">
              <Check className="h-5 w-5 text-[#3ECFCF]" aria-hidden />
              {t("Richiesta di prova inviata ✓")}
            </p>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div
        className={cn(
          "vu-demo-request-bar fixed inset-x-0 z-[55] mx-auto w-full px-2",
          APP_SHELL_WIDTH_CLASS,
        )}
        style={{
          bottom: "calc(5.15rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div className="flex flex-col gap-2 rounded-[14px] border border-white/10 bg-surface px-3 py-2 shadow-[0_-8px_28px_rgba(0,0,0,0.35)]">
          <p className="min-w-0 truncate font-[family-name:var(--font-brand)] text-[17px] font-bold text-primary-black">
            {location.name}
          </p>
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={phase !== "idle"}
            className={`${DEMO_PRIMARY_BUTTON} min-h-[50px] w-full px-3 py-2 text-center text-[17px] leading-tight disabled:opacity-80`}
          >
            {phase === "sending" ? (
              <span className="inline-flex items-center gap-2">
                <Loader2
                  className="h-5 w-5 shrink-0 motion-reduce:animate-none animate-spin"
                  aria-hidden
                />
                {t("Invio in corso…")}
              </span>
            ) : (
              t("Invia richiesta di disponibilità")
            )}
          </button>
        </div>
        {error ? (
          <p className="mt-1 px-1 text-center text-xs font-semibold text-brand-pink">
            {t(error)}
          </p>
        ) : null}
      </div>
      {sheet}
    </>
  );
}
