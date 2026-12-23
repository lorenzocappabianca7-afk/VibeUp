"use client";

import {
  formatPartyDay,
  receivedAgoLabel,
  requestDateOccupied,
  responseDeadlineLabel,
} from "@/lib/manager-request-view";
import { formatEuro } from "@/lib/locale/format";
import { requestServiceLines } from "@/lib/request-service-lines";
import type { AvailabilityRequest } from "@/types/availability-request";
import { ChevronRight } from "lucide-react";
import { useState } from "react";

export function ManagerRequestCard({
  request,
  others,
  expanded,
  busy,
  error,
  onExpand,
  onAccept,
  onDecline,
  onPropose,
}: {
  request: AvailabilityRequest;
  others: AvailabilityRequest[];
  expanded: boolean;
  busy?: boolean;
  error?: string | null;
  onExpand?: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onPropose: (input: { date: string; time: string; endTime: string; note: string }) => void;
}) {
  const payload = request.eventPayload;
  const serviceLines = requestServiceLines(payload.services);
  const occupied = requestDateOccupied(request, others);
  const [proposing, setProposing] = useState(false);
  const [date, setDate] = useState(payload.date);
  const [time, setTime] = useState(payload.time);
  const [endTime, setEndTime] = useState(payload.endTime);
  const [note, setNote] = useState("");

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={onExpand}
        className="flex w-full items-center justify-between rounded-[22px] border border-platform-border bg-platform-surface px-4 py-4 text-left"
      >
        <span>
          <span className="block font-[family-name:var(--font-brand)] text-[16px] font-extrabold text-platform-text">
            {payload.title}
          </span>
          <span className="mt-0.5 block text-[13px] text-platform-text-secondary">
            {formatPartyDay(payload.date)} · {payload.guestCount} ospiti
          </span>
        </span>
        <ChevronRight className="h-[18px] w-[18px] text-platform-text-secondary" aria-hidden />
      </button>
    );
  }

  return (
    <article className="flex flex-col gap-3.5 rounded-[22px] border border-platform-border bg-platform-surface p-4">
      <div className="flex items-start justify-between gap-2.5">
        <div>
          <p className="font-[family-name:var(--font-brand)] text-[17px] font-extrabold text-platform-text">
            {payload.title}
          </p>
          <p className="text-[13px] text-platform-text-secondary">
            {receivedAgoLabel(request.createdAt)}
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-platform-pink-muted px-2.5 py-1 text-[12px] font-semibold text-platform-pink">
          {responseDeadlineLabel(request.createdAt)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {[
          ["Data", formatPartyDay(payload.date)],
          ["Orario", `${payload.time} – ${payload.endTime}`],
          ["Ospiti", String(payload.guestCount)],
          ["Pacchetto", formatEuro("it", payload.totalCost)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[14px] bg-platform-divider px-3 py-2.5">
            <p className="text-[12px] text-platform-text-secondary">{label}</p>
            <p className="text-[14px] font-semibold text-platform-text">{value}</p>
          </div>
        ))}
      </div>

      {serviceLines.length > 0 ? (
        <div className="rounded-[14px] bg-platform-divider px-3 py-2.5">
          <p className="text-[12px] text-platform-text-secondary">Servizi</p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {serviceLines.map((line) => (
              <li key={line} className="text-[14px] font-semibold text-platform-text">
                {line}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {occupied ? (
        <p className="text-[13px] font-semibold text-platform-pink">
          Data già occupata nel tuo calendario
        </p>
      ) : (
        <p className="text-[13px] text-platform-text-secondary">
          Data libera nel tuo calendario{" "}
          <span className="font-semibold text-platform-teal">✓</span>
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
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Nota per l’organizzatore"
            className="min-h-20 rounded-[14px] border border-platform-border bg-platform-bg px-3 py-2 text-platform-text"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => onPropose({ date, time, endTime, note })}
            className="h-12 rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-ink-inverse disabled:opacity-60"
          >
            Invia proposta
          </button>
          <button
            type="button"
            onClick={() => setProposing(false)}
            className="h-11 rounded-full border border-platform-border text-[13.5px] font-semibold text-platform-text"
          >
            Indietro
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={onAccept}
            className="h-12 rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-ink-inverse disabled:opacity-60"
          >
            Accetta
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setProposing(true)}
              className="h-11 rounded-full border border-platform-border text-[13.5px] font-semibold text-platform-text disabled:opacity-60"
            >
              Proponi altro
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onDecline}
              className="h-11 rounded-full border border-platform-border text-[13.5px] font-semibold text-platform-text-secondary disabled:opacity-60"
            >
              Rifiuta
            </button>
          </div>
        </>
      )}
      {error ? <p className="text-[13px] font-semibold text-platform-pink">{error}</p> : null}
    </article>
  );
}
