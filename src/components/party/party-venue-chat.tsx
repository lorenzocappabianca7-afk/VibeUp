"use client";

import { useAvailabilityRequests } from "@/context/availability-request-context";
import {
  formatChatTime,
  useChat,
  type ChatMessage,
} from "@/context/chat-context";
import {
  formatChatEventDay,
  formatChatEventPrice,
  formatChatEventTime,
} from "@/lib/chat/request-events";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

export function PartyVenueChat({
  requestId,
  locationId,
  locationName,
}: {
  requestId?: string;
  locationId: string;
  locationName: string;
}) {
  const {
    conversations,
    getMessages,
    openConversation,
    closeConversation,
    sendMessage,
    openRequestConversation,
    startVendorConversation,
  } = useChat();
  const { requests, confirmProposedAvailability, rejectProposedAvailability } =
    useAvailabilityRequests();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function openThread() {
      const existing = conversations.find(
        (item) =>
          (requestId && item.requestId === requestId) ||
          item.locationId === locationId,
      );
      if (existing) {
        if (!cancelled) {
          setConversationId(existing.id);
          openConversation(existing.id);
        }
        return;
      }
      const result = requestId
        ? await openRequestConversation(requestId)
        : await startVendorConversation({
            displayName: locationName,
            locationId,
            category: "locali",
          });
      if (!cancelled && result.ok) {
        setConversationId(result.conversationId);
        openConversation(result.conversationId);
      }
    }
    void openThread();
    return () => {
      cancelled = true;
      closeConversation();
    };
    // Open once per request/location.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationId, requestId]);

  const messages = conversationId ? getMessages(conversationId) : [];
  const request = requests.find((item) => item.id === requestId);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (!conversationId) return;
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const result = await sendMessage(conversationId, body);
    setSending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDraft("");
  }

  return (
    <section
      id="party-venue-chat"
      className="overflow-hidden rounded-[22px] border border-platform-border bg-platform-surface"
    >
      <div className="border-b border-platform-divider px-4 py-3">
        <p className="font-[family-name:var(--font-brand)] text-[16px] font-extrabold">
          Messaggi con il locale
        </p>
        <p className="text-[12.5px] text-platform-text-secondary">{locationName}</p>
      </div>
      <div
        ref={listRef}
        className="flex max-h-64 flex-col gap-2 overflow-y-auto px-3 py-3"
      >
        {messages.length === 0 ? (
          <p className="px-1 text-[13px] text-platform-text-tertiary">
            Scrivi al locale per questa richiesta.
          </p>
        ) : (
          messages.map((message) => (
            <PartyChatBubble
              key={message.id}
              message={message}
              pendingProposal={request?.status === "pending_user_review_proposal"}
              onAccept={() => {
                const slot = request?.managerProposedDates?.[0];
                if (!request || !slot?.date) return;
                void confirmProposedAvailability(request.id, {
                  selectedDate: slot.date,
                  selectedPrice:
                    typeof request.managerProposedPrice === "number"
                      ? request.managerProposedPrice
                      : null,
                });
              }}
              onReject={() => {
                if (!request) return;
                void rejectProposedAvailability(request.id);
              }}
            />
          ))
        )}
      </div>
      {request?.status === "pending_user_review_proposal" ? (
        <div className="mx-3 mb-3 rounded-[16px] border border-platform-pink bg-platform-bg p-3">
          <p className="text-[13.5px] font-extrabold">
            Il locale ti ha proposto una modifica
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void rejectProposedAvailability(request.id)}
              className="h-11 whitespace-nowrap rounded-full border border-platform-border px-4 text-[13px] font-semibold"
            >
              Rifiuta
            </button>
            <button
              type="button"
              onClick={() => {
                const slot = request.managerProposedDates?.[0];
                if (!slot?.date) return;
                void confirmProposedAvailability(request.id, {
                  selectedDate: slot.date,
                  selectedPrice:
                    typeof request.managerProposedPrice === "number"
                      ? request.managerProposedPrice
                      : null,
                });
              }}
              className="h-11 whitespace-nowrap rounded-full bg-platform-pink px-4 text-[13px] font-extrabold text-ink-inverse"
            >
              Accetta la proposta
            </button>
          </div>
        </div>
      ) : null}
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="flex items-center gap-2 border-t border-platform-divider px-3 py-2.5"
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Scrivi un messaggio…"
          aria-label="Messaggio"
          className="h-11 min-w-0 flex-1 rounded-full border border-platform-border bg-platform-bg px-4 text-[14px] text-platform-text outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending || !conversationId}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-platform-pink text-platform-bg disabled:opacity-40"
          aria-label="Invia"
        >
          <ArrowRight className="h-[18px] w-[18px]" aria-hidden />
        </button>
      </form>
      {error ? (
        <p className="px-4 pb-3 text-[13px] font-semibold text-platform-pink">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function PartyChatBubble({
  message,
  pendingProposal,
  onAccept,
  onReject,
}: {
  message: ChatMessage;
  pendingProposal: boolean;
  onAccept: () => void;
  onReject: () => void;
}) {
  const mine = message.sender === "me";
  if (message.event?.kind === "proposal") {
    const event = message.event;
    const slot = event.proposedSlots?.[0];
    return (
      <div className="max-w-[92%] self-start rounded-[16px] border border-platform-border bg-platform-bg p-3">
        <p className="text-[13.5px] font-extrabold">{event.locationName} propone:</p>
        {event.originalDate ? (
          <p className="mt-1 text-[12.5px] text-platform-text-tertiary line-through">
            {formatChatEventDay(event.originalDate)}
          </p>
        ) : null}
        <p className="mt-1 text-[13.5px] font-semibold">
          {formatChatEventDay(slot?.date)}
          {formatChatEventTime(slot?.time, slot?.endTime)
            ? ` · ${formatChatEventTime(slot?.time, slot?.endTime)}`
            : ""}
        </p>
        <p className="text-[12.5px] text-platform-text-secondary">
          {[
            event.guestCount ? `${event.guestCount} ospiti` : "",
            formatChatEventPrice(event.price),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {pendingProposal ? (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReject}
              className="h-10 whitespace-nowrap rounded-full border border-platform-border px-3 text-[12.5px] font-semibold"
            >
              Rifiuta
            </button>
            <button
              type="button"
              onClick={onAccept}
              className="h-10 whitespace-nowrap rounded-full bg-platform-pink px-3 text-[12.5px] font-extrabold text-ink-inverse"
            >
              Accetta la proposta
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-0.5", mine ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[82%] px-3 py-2 text-[14px] leading-[1.4]",
          mine
            ? "rounded-[16px_16px_6px_16px] bg-platform-pink text-platform-bg"
            : "rounded-[16px_16px_16px_6px] border border-platform-border bg-platform-bg text-platform-text",
        )}
      >
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
      </div>
      <p className="text-[11px] text-platform-text-tertiary">
        {formatChatTime(message.createdAt)}
      </p>
    </div>
  );
}
