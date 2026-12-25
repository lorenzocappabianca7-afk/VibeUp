"use client";

import { ManagerRequestCard } from "@/components/availability/manager-request-card";
import {
  ManagerAppHeader,
  useManagerVenue,
} from "@/components/manager/manager-app-header";
import { PlatformEmptyState } from "@/components/platform/empty-state";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useChat } from "@/context/chat-context";
import { useInboxBadge } from "@/context/inbox-badge-context";
import {
  isConfirmedRequest,
  isPastRequest,
  isWaitingRequest,
} from "@/lib/manager-request-view";
import { todayIso } from "@/lib/calendar-date";
import { Inbox } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Filter = "reply" | "waiting" | "confirmed" | "past";

export function PlatformManagerRequestsScreen({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const { venueName, listingId } = useManagerVenue();
  const {
    pendingManagerRequests,
    managedRequests,
    acceptAvailabilityRequest,
    declineAvailabilityRequest,
    proposeAvailabilityRequest,
  } = useAvailabilityRequests();
  const { markNotificationIdsSeen } = useInboxBadge();
  const { openRequestConversation } = useChat();
  const [filter, setFilter] = useState<Filter>("reply");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const [blockedDates, setBlockedDates] = useState<
    Array<{ listingId: string; date: string }>
  >([]);
  const [googleConnected, setGoogleConnected] = useState(false);

  const today = todayIso();
  const waiting = managedRequests.filter(
    (item) => isWaitingRequest(item) && !isPastRequest(item, today),
  );
  const confirmed = managedRequests.filter(
    (item) => isConfirmedRequest(item) && !isPastRequest(item, today),
  );
  const past = managedRequests.filter((item) => isPastRequest(item, today));
  const visible =
    filter === "reply"
      ? pendingManagerRequests
      : filter === "waiting"
        ? waiting
        : filter === "confirmed"
          ? confirmed
          : past;
  const expandedId = openId ?? (filter === "reply" ? pendingManagerRequests[0]?.id ?? null : null);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("request");
    const fromStore = sessionStorage.getItem("vibeup-open-request");
    const requestedId = fromUrl || fromStore;
    if (!requestedId) return;
    const match = managedRequests.find((item) => item.id === requestedId);
    if (!match) return;
    if (match.status === "pending_manager") setFilter("reply");
    else if (isWaitingRequest(match)) setFilter("waiting");
    else if (isConfirmedRequest(match) && !isPastRequest(match, today)) {
      setFilter("confirmed");
    } else setFilter("past");
    setOpenId(requestedId);
    sessionStorage.removeItem("vibeup-open-request");
  }, [managedRequests, today]);

  useEffect(() => {
    function openStoredRequest() {
      const requestedId = sessionStorage.getItem("vibeup-open-request");
      if (!requestedId) return;
      const match = managedRequests.find((item) => item.id === requestedId);
      if (!match) return;
      if (match.status === "pending_manager") setFilter("reply");
      else if (isWaitingRequest(match)) setFilter("waiting");
      else if (isConfirmedRequest(match) && !isPastRequest(match, today)) {
        setFilter("confirmed");
      } else setFilter("past");
      setOpenId(requestedId);
      sessionStorage.removeItem("vibeup-open-request");
    }
    window.addEventListener("vibeup-open-request", openStoredRequest);
    return () => window.removeEventListener("vibeup-open-request", openStoredRequest);
  }, [managedRequests, today]);

  useEffect(() => {
    markNotificationIdsSeen(pendingManagerRequests.map((item) => item.id));
  }, [markNotificationIdsSeen, pendingManagerRequests]);

  useEffect(() => {
    let cancelled = false;
    async function loadBlocked() {
      const query = listingId ? `?listingId=${encodeURIComponent(listingId)}` : "";
      const response = await fetch(`/api/manager/calendar${query}`, { credentials: "same-origin" });
      if (!response.ok) return;
      const payload = (await response.json().catch(() => null)) as {
        blocked?: Array<{ listingId: string; date: string }>;
        google?: { connected?: boolean };
        googleBusy?: Array<{ listingId: string; date: string }>;
      } | null;
      if (!cancelled) {
        setBlockedDates([...(payload?.blocked ?? []), ...(payload?.googleBusy ?? [])]);
        setGoogleConnected(Boolean(payload?.google?.connected));
      }
    }
    void loadBlocked();
    return () => {
      cancelled = true;
    };
  }, [listingId]);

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

  const filters = useMemo(
    () =>
      [
        ["reply", "Da rispondere"],
        ["waiting", "In attesa"],
        ["confirmed", "Confermate"],
        ["past", "Passate"],
      ] as const,
    [],
  );

  return (
    <div className="flex flex-col gap-3.5 px-1 pb-8 text-platform-text">
      {embedded ? null : <ManagerAppHeader />}

      <div className="flex flex-col gap-0.5">
        <p className="text-[14px] text-platform-text-secondary">{venueName}</p>
        <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
          Richieste
        </h1>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col gap-0.5 rounded-[14px] bg-platform-pink-muted px-3 py-2.5">
          <span className="font-[family-name:var(--font-brand)] text-[20px] font-black text-platform-pink">
            {pendingManagerRequests.length}
          </span>
          <span className="text-[11.5px] text-platform-text-secondary">da rispondere</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-[14px] bg-platform-surface px-3 py-2.5">
          <span className="font-[family-name:var(--font-brand)] text-[20px] font-black">
            {waiting.length}
          </span>
          <span className="text-[11.5px] text-platform-text-secondary">in attesa</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-[14px] bg-platform-teal-muted px-3 py-2.5">
          <span className="font-[family-name:var(--font-brand)] text-[20px] font-black text-platform-teal">
            {confirmed.length}
          </span>
          <span className="text-[11.5px] text-platform-text-secondary">confermate</span>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto pb-1">
        {filters.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setFilter(id);
              setOpenId(null);
            }}
            className={`h-[34px] shrink-0 rounded-full px-2.5 text-[12.5px] ${
              filter === id
                ? "bg-platform-text font-semibold text-platform-bg"
                : "border border-platform-border text-platform-text-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {visible.length === 0 ? (
          <PlatformEmptyState
            icon={Inbox}
            title="Nessuna richiesta in questa scheda"
            body="Quando arriva una richiesta, la trovi qui."
          />
        ) : (
          visible.map((request) => (
            <ManagerRequestCard
              key={request.id}
              request={request}
              others={managedRequests}
              blockedDates={blockedDates}
              googleConnected={googleConnected}
              expanded={expandedId === request.id}
              busy={busyId === request.id}
              error={errorById[request.id]}
              canRespond={request.status === "pending_manager"}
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
              onWrite={() =>
                void run(request.id, async () => {
                  const result = await openRequestConversation(request.id);
                  return result.ok ? { ok: true } : result;
                })
              }
            />
          ))
        )}
      </div>
    </div>
  );
}
