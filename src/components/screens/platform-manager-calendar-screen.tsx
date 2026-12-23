"use client";

import { useAvailabilityRequests } from "@/context/availability-request-context";
import { managerVenueEventsForDisplay } from "@/lib/manager-venue-events";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

const WEEKDAYS = ["L", "M", "M", "G", "V", "S", "D"];

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toIso(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monthLabel(date: Date) {
  return new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric" }).format(date);
}

function dayLabel(iso: string) {
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${iso}T12:00:00`));
}

export function PlatformManagerCalendarScreen() {
  const { managedRequests } = useAvailabilityRequests();
  const events = useMemo(
    () =>
      managerVenueEventsForDisplay(managedRequests).filter(
        (event) => event.status !== "cancelled",
      ),
    [managedRequests],
  );
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const monthEvents = events.filter((event) => {
    const date = new Date(`${event.date}T12:00:00`);
    return (
      date.getFullYear() === month.getFullYear() &&
      date.getMonth() === month.getMonth()
    );
  });
  const eventDates = new Set(monthEvents.map((event) => event.date));
  const first = startOfMonth(month);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

  return (
    <div className="flex flex-col gap-4 px-1 pb-8 text-platform-text">
      <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
        Calendario
      </h1>
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold capitalize">{monthLabel(month)}</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))
            }
            className="flex h-11 w-11 items-center justify-center rounded-full border border-platform-border"
            aria-label="Mese precedente"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))
            }
            className="flex h-11 w-11 items-center justify-center rounded-full border border-platform-border"
            aria-label="Mese successivo"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="lg:hidden">
        {monthEvents.length === 0 ? (
          <p className="rounded-[22px] border border-platform-border bg-platform-surface px-4 py-8 text-center text-[14px] text-platform-text-secondary">
            Nessuna festa in questo mese.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {monthEvents.map((event) => (
              <li
                key={event.id}
                className="rounded-[18px] border border-platform-border bg-platform-surface px-4 py-3"
              >
                <p className="font-semibold">{event.title}</p>
                <p className="text-[13px] text-platform-text-secondary">
                  {dayLabel(event.date)} · {event.startTime}–{event.endTime} · {event.guestCount} ospiti
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="hidden lg:block">
        <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-platform-text-secondary">
          {WEEKDAYS.map((day, index) => (
            <span key={`${day}-${index}`}>{day}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: offset }, (_, index) => (
            <span key={`empty-${index}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const date = new Date(month.getFullYear(), month.getMonth(), index + 1);
            const iso = toIso(date);
            const hasEvent = eventDates.has(iso);
            return (
              <div
                key={iso}
                className={`flex h-12 flex-col items-center justify-center rounded-xl text-[13px] ${
                  hasEvent
                    ? "bg-platform-teal-muted font-semibold text-platform-teal"
                    : "text-platform-text"
                }`}
              >
                {index + 1}
              </div>
            );
          })}
        </div>
        {monthEvents.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-2">
            {monthEvents.map((event) => (
              <li
                key={event.id}
                className="rounded-[18px] border border-platform-border bg-platform-surface px-4 py-3"
              >
                <p className="font-semibold">{event.title}</p>
                <p className="text-[13px] text-platform-text-secondary">
                  {dayLabel(event.date)} · {event.startTime}–{event.endTime}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
