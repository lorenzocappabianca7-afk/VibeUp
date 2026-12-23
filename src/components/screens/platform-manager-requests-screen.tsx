"use client";

import { ManagerRequestCard } from "@/components/availability/manager-request-card";
import { SafeImage } from "@/components/ui/safe-image";
import { useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useInboxBadge } from "@/context/inbox-badge-context";
import { getLocationById } from "@/lib/location";
import { listingsForBusiness } from "@/lib/manager-listings";
import {
  isConfirmedRequest,
  isPastRequest,
} from "@/lib/manager-request-view";
import { todayIso } from "@/lib/calendar-date";
import { useEffect, useMemo, useState } from "react";

type Tab = "new" | "confirmed" | "past";

export function PlatformManagerRequestsScreen() {
  const { businessProfile, currentUser, managedListings } = useAppState();
  const {
    pendingManagerRequests,
    managedRequests,
    acceptAvailabilityRequest,
    declineAvailabilityRequest,
    proposeAvailabilityRequest,
  } = useAvailabilityRequests();
  const { markNotificationIdsSeen } = useInboxBadge();
  const [tab, setTab] = useState<Tab>("new");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  const listing = listingsForBusiness(managedListings, {
    email: currentUser.email,
    businessName: businessProfile?.businessName,
  })[0];
  const catalog = listing?.location ?? getLocationById("loc-vittorina");
  const venueName =
    listing?.location.name ??
    businessProfile?.businessName ??
    currentUser.name ??
    "Il locale";
  const imageUrl = listing?.location.imageUrl ?? catalog?.imageUrl ?? "";
  const isVenue = !businessProfile || businessProfile.category === "locale";

  const today = todayIso();
  const confirmed = managedRequests.filter(
    (item) => isConfirmedRequest(item) && !isPastRequest(item, today),
  );
  const past = managedRequests.filter((item) => isPastRequest(item, today));
  const visible =
    tab === "new" ? pendingManagerRequests : tab === "confirmed" ? confirmed : past;
  const expandedId = openId ?? pendingManagerRequests[0]?.id ?? null;

  async function run(
    requestId: string,
    action: () => Promise<{ ok: true } | { ok: false; error: string }>,
  ) {
    setBusyId(requestId);
    setErrorById((prev) => {
      const next = { ...prev };
      delete next[requestId];
      return next;
    });
    const result = await action();
    setBusyId(null);
    if (!result.ok) {
      setErrorById((prev) => ({ ...prev, [requestId]: result.error }));
    }
  }

  useEffect(() => {
    markNotificationIdsSeen(pendingManagerRequests.map((item) => item.id));
  }, [markNotificationIdsSeen, pendingManagerRequests]);

  const headerLabel = isVenue ? "AREA LOCALE" : "AREA FORNITORE";

  const tabs = useMemo(
    () =>
      [
        ["new", `Nuove · ${pendingManagerRequests.length}`],
        ["confirmed", "Confermate"],
        ["past", "Passate"],
      ] as const,
    [pendingManagerRequests.length],
  );

  return (
    <div className="flex flex-col gap-4 px-1 pb-8 text-platform-text">
      <div className="flex items-center gap-3">
        <div className="relative h-11 w-11 overflow-hidden rounded-[13px] bg-platform-surface">
          {imageUrl ? (
            <SafeImage src={imageUrl} alt="" fill className="object-cover" sizes="44px" />
          ) : null}
        </div>
        <div>
          <p className="text-[12px] font-bold tracking-[1px] text-platform-teal">
            {headerLabel}
          </p>
          <p className="font-[family-name:var(--font-brand)] text-[18px] font-extrabold">
            {venueName}
          </p>
        </div>
      </div>

      <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
        Richieste
      </h1>

      <div className="grid grid-cols-3 gap-1 rounded-[14px] bg-platform-surface p-1">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`h-[38px] rounded-[11px] text-[13.5px] ${
              tab === id
                ? "bg-platform-text font-semibold text-ink-inverse"
                : "text-platform-text-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {visible.length === 0 ? (
          <p className="rounded-[22px] border border-platform-border bg-platform-surface px-4 py-8 text-center text-[14px] text-platform-text-secondary">
            Nessuna richiesta in questa scheda.
          </p>
        ) : tab === "new" ? (
          visible.map((request) => (
            <ManagerRequestCard
              key={request.id}
              request={request}
              others={managedRequests}
              expanded={expandedId === request.id}
              busy={busyId === request.id}
              error={errorById[request.id]}
              onExpand={() => setOpenId(request.id)}
              onAccept={() =>
                void run(request.id, () => acceptAvailabilityRequest(request.id))
              }
              onDecline={() =>
                void run(request.id, () => declineAvailabilityRequest(request.id))
              }
              onPropose={(input) =>
                void run(request.id, () =>
                  proposeAvailabilityRequest(request.id, input),
                )
              }
            />
          ))
        ) : (
          visible.map((request) => (
            <div
              key={request.id}
              className="rounded-[22px] border border-platform-border bg-platform-surface px-4 py-4"
            >
              <p className="font-[family-name:var(--font-brand)] text-[16px] font-extrabold">
                {request.eventPayload.title}
              </p>
              <p className="mt-0.5 text-[13px] text-platform-text-secondary">
                {request.eventPayload.date} · {request.eventPayload.guestCount} ospiti
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
