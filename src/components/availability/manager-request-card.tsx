"use client";

import { PartyContactsCard } from "@/components/party/party-contacts-card";
import { PlatformButton } from "@/components/platform/button";
import { PlatformChip } from "@/components/platform/chip";
import {
  formatPartyDay,
  requestDateOccupied,
  responseDeadlineLabel,
} from "@/lib/manager-request-view";
import { formatEuro } from "@/lib/locale/format";
import { requestServiceLines } from "@/lib/request-service-lines";
import type { AvailabilityRequest } from "@/types/availability-request";
import { CalendarCheck } from "lucide-react";
import { useState } from "react";

export function ManagerRequestCard({
  request,
  others,
  blockedDates,
  expanded,
  busy,
  error,
  canRespond,
  googleConnected,
  onExpand,
  onAccept,
  onDecline,
  onPropose,
  onWrite,
}: {
  request: AvailabilityRequest;
  others: AvailabilityRequest[];
  blockedDates: Array<string | { listingId: string; date: string }>;
  expanded: boolean;
  busy?: boolean;
  error?: string | null;
  canRespond: boolean;
  googleConnected?: boolean;
  onExpand?: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onPropose: (input: {
    date: string;
    time: string;
    endTime: string;
    note: string;
    price: number | null;
  }) => void;
  onWrite: () => void;
}) {
  const payload = request.eventPayload;
  const firstName = request.requesterName.trim().split(/\s+/)[0];
  const requestTitle = firstName ? `18 di ${firstName}` : payload.title;
  const serviceLines = requestServiceLines(payload.services);
  const occupied = requestDateOccupied(
    request,
    others,
    blockedDates.flatMap((item) =>
      typeof item === "string"
        ? [item]
        : item.listingId === request.locationId
          ? [item.date]
          : [],
    ),
  );
  const [proposing, setProposing] = useState(false);
  const [date, setDate] = useState(payload.date);
  const [time, setTime] = useState(payload.time);
  const [endTime, setEndTime] = useState(payload.endTime);
  const [note, setNote] = useState("");
  const [price, setPrice] = useState(
    payload.totalCost > 0 ? String(payload.totalCost) : "",
  );

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={onExpand}
        className="flex w-full items-center gap-3 rounded-[20px] border border-platform-border bg-platform-surface px-4 py-3.5 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-platform-text">
            {requestTitle}
            {payload.trial ? " · Prova" : ""}
          </span>
          <span className="mt-0.5 block text-[12.5px] text-platform-text-secondary">
            {formatPartyDay(payload.date)} · {payload.guestCount} ospiti
          </span>
        </span>
        {occupied ? (
          <span className="shrink-0 rounded-full bg-platform-text px-2.5 py-1 text-[12px] font-semibold text-platform-bg">
            ⚠ Data occupata
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <article className="flex flex-col gap-3 rounded-[22px] border border-platform-border bg-platform-surface p-4">
      <div className="flex items-start justify-between gap-2.5">
        <div>
          <p className="font-[family-name:var(--font-brand)] text-[17px] font-extrabold text-platform-text">
            {requestTitle}
            {payload.trial ? " · Prova" : ""}
          </p>
          <p className="text-[13px] text-platform-text-secondary">
            {formatPartyDay(payload.date)} · {payload.time} – {payload.endTime} ·{" "}
            {payload.guestCount} ospiti
          </p>
        </div>
        {canRespond ? (
          <span className="shrink-0 whitespace-nowrap rounded-full bg-platform-pink-muted px-2.5 py-1 text-[12px] font-semibold text-platform-pink">
            {responseDeadlineLabel(request.createdAt)}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <PlatformChip className="min-h-7 bg-platform-divider px-2.5 text-[12.5px]">
          Pacchetto {formatEuro("it", payload.totalCost)}
        </PlatformChip>
        {serviceLines.map((line) => (
          <PlatformChip
            key={line}
            tone={line.includes("incluso") ? "included" : "neutral"}
            className="min-h-7 px-2.5 text-[12.5px]"
          >
            {line.includes("incluso") ? `✓ ${line}` : line}
          </PlatformChip>
        ))}
      </div>

      {occupied ? (
        <p className="text-[13px] font-semibold text-platform-text">⚠ Data occupata</p>
      ) : (
        <p className="flex items-center gap-1.5 text-[13px] text-platform-teal">
          <CalendarCheck className="h-[15px] w-[15px]" strokeWidth={2.2} aria-hidden />
          {googleConnected ? "Libero anche su Google Calendar" : "Libero"}
        </p>
      )}

      {proposing ? (
        <div className="flex flex-col gap-2">
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="h-11 rounded-[14px] border border-platform-border bg-platform-bg px-3 text-platform-text"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="h-11 rounded-[14px] border border-platform-border bg-platform-bg px-3 text-platform-text"
            />
            <input
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              className="h-11 rounded-[14px] border border-platform-border bg-platform-bg px-3 text-platform-text"
            />
          </div>
          <input
            type="number"
            min={0}
            inputMode="decimal"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            placeholder="Prezzo proposto"
            className="h-11 rounded-[14px] border border-platform-border bg-platform-bg px-3 text-platform-text"
          />
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Nota per l’organizzatore"
            className="min-h-20 rounded-[14px] border border-platform-border bg-platform-bg px-3 py-2 text-platform-text"
          />
          <PlatformButton
            disabled={busy}
            onClick={() => {
              const parsed = Number(price);
              onPropose({
                date,
                time,
                endTime,
                note,
                price: Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
              });
            }}
            className="h-12 w-full"
          >
            Invia proposta
          </PlatformButton>
          <PlatformButton
            variant="secondary"
            onClick={() => setProposing(false)}
            className="h-11 w-full"
          >
            Indietro
          </PlatformButton>
        </div>
      ) : (
        <>
          {canRespond ? (
            <PlatformButton
              disabled={busy}
              onClick={onAccept}
              className="h-12 w-full"
            >
              Accetta
            </PlatformButton>
          ) : null}
          <div className={`grid gap-2 ${canRespond ? "grid-cols-3" : "grid-cols-1"}`}>
            {canRespond ? (
              <PlatformButton
                variant="secondary"
                disabled={busy}
                onClick={() => setProposing(true)}
                className="h-[42px] whitespace-nowrap px-3 text-[13px]"
              >
                Proponi
              </PlatformButton>
            ) : null}
            <PlatformButton
              variant="secondary"
              disabled={busy}
              onClick={onWrite}
              className="h-[42px] whitespace-nowrap px-3 text-[13px]"
            >
              Scrivi
            </PlatformButton>
            {canRespond ? (
              <PlatformButton
                variant="secondary"
                disabled={busy}
                onClick={onDecline}
                className="h-[42px] whitespace-nowrap px-3 text-[13px] text-platform-text-secondary"
              >
                Rifiuta
              </PlatformButton>
            ) : null}
          </div>
        </>
      )}
      {request.status === "confirmed" ? (
        <PartyContactsCard requestId={request.id} role="manager" />
      ) : null}
      {error ? <p className="text-[13px] font-semibold text-platform-pink">{error}</p> : null}
    </article>
  );
}
