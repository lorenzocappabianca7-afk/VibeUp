import { parseIsoDate } from "@/lib/calendar-date";

/** Confirmation window after manager accept / proposal forward. */
export const CONFIRMATION_DEADLINE_DAYS = 3;
export const CONFIRMATION_DEADLINE_MS =
  CONFIRMATION_DEADLINE_DAYS * 24 * 60 * 60 * 1000;

/** Send reminder when fewer than this many ms remain before deadline. */
export const CONFIRMATION_REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;

export type ConfirmationPartySlot = {
  date?: string | null;
  time?: string | null;
};

function partyStartMs(party?: ConfirmationPartySlot | null): number | null {
  if (!party?.date) return null;
  const parsed = parseIsoDate(party.date);
  if (!parsed) return null;
  const [hours, minutes] = (party.time || "21:00").split(":").map(Number);
  return new Date(
    parsed.year,
    parsed.month - 1,
    parsed.day,
    Number.isFinite(hours) ? hours : 21,
    Number.isFinite(minutes) ? minutes : 0,
    0,
    0,
  ).getTime();
}

/** End of the calendar day before the party, local time. */
function dayBeforePartyEndMs(partyDate: string): number | null {
  const parsed = parseIsoDate(partyDate);
  if (!parsed) return null;
  return new Date(
    parsed.year,
    parsed.month - 1,
    parsed.day - 1,
    23,
    59,
    59,
    999,
  ).getTime();
}

export function computeConfirmationDeadline(
  from: Date = new Date(),
  party?: ConfirmationPartySlot | null,
): string {
  const fromMs = from.getTime();
  let deadlineMs = fromMs + CONFIRMATION_DEADLINE_MS;
  const startMs = partyStartMs(party);
  if (startMs != null && party?.date) {
    const dayBeforeEnd = dayBeforePartyEndMs(party.date);
    let cap = dayBeforeEnd ?? startMs - 60 * 60 * 1000;
    if (cap <= fromMs) {
      cap = startMs - 60 * 60 * 1000;
    }
    if (cap <= fromMs) {
      cap = Math.min(startMs - 5 * 60 * 1000, fromMs + 60 * 60 * 1000);
    }
    if (cap >= startMs) {
      cap = startMs - 5 * 60 * 1000;
    }
    deadlineMs = Math.min(deadlineMs, cap);
  }
  if (deadlineMs <= fromMs) {
    deadlineMs = fromMs + 15 * 60 * 1000;
    if (startMs != null && deadlineMs >= startMs) {
      deadlineMs = Math.max(fromMs + 60 * 1000, startMs - 60 * 1000);
    }
  }
  return new Date(deadlineMs).toISOString();
}

export function confirmationSlotFromRequest(request: {
  status: string;
  eventPayload: { date: string; time?: string };
  managerProposedDates?: Array<{ date: string; time?: string }> | null;
  userSelectedDate?: string | null;
}): ConfirmationPartySlot {
  if (request.status === "pending_user_review_proposal") {
    const slot = request.managerProposedDates?.[0];
    if (slot?.date) return { date: slot.date, time: slot.time };
  }
  return {
    date: request.userSelectedDate || request.eventPayload.date,
    time: request.eventPayload.time,
  };
}

export function formatConfirmationDeadlineIt(
  iso: string | null | undefined,
): string | null {
  if (!iso) return null;
  const stamp = Date.parse(iso);
  if (!Number.isFinite(stamp)) return null;
  return new Intl.DateTimeFormat("it-IT", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(stamp));
}

export function confirmationDeadlineCountdownLabel(
  iso: string | null | undefined,
  now = Date.now(),
): string | null {
  if (!iso) return null;
  const stamp = Date.parse(iso);
  if (!Number.isFinite(stamp)) return null;
  const remaining = stamp - now;
  if (remaining <= 0) return "Scaduta";
  const hours = Math.ceil(remaining / (60 * 60 * 1000));
  if (hours < 48) {
    return hours <= 1 ? "Meno di 1 ora" : `${hours} ore rimanenti`;
  }
  const days = Math.ceil(remaining / (24 * 60 * 60 * 1000));
  return days === 1 ? "1 giorno rimanente" : `${days} giorni rimanenti`;
}
