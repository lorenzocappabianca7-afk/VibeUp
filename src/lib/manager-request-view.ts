import { parseIsoDate } from "@/lib/calendar-date";
import type { AvailabilityRequest } from "@/types/availability-request";

const RESPONSE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function formatPartyDay(iso: string) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "long",
  }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
}

export function receivedAgoLabel(createdAt: string, now = Date.now()) {
  const stamp = Date.parse(createdAt);
  if (!Number.isFinite(stamp)) return "Ricevuta ora";
  const minutes = Math.max(0, Math.round((now - stamp) / 60_000));
  if (minutes < 1) return "Ricevuta ora";
  if (minutes < 60) return `Ricevuta ${minutes} min fa`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Ricevuta ${hours} ${hours === 1 ? "ora" : "ore"} fa`;
  const days = Math.round(hours / 24);
  return `Ricevuta ${days} ${days === 1 ? "giorno" : "giorni"} fa`;
}

export function responseDeadlineLabel(createdAt: string, now = Date.now()) {
  const stamp = Date.parse(createdAt);
  if (!Number.isFinite(stamp)) return "Entro 24 h";
  const left = stamp + RESPONSE_WINDOW_MS - now;
  if (left <= 0) return "Scaduta";
  const hours = Math.max(1, Math.ceil(left / 3_600_000));
  return `Entro ${hours} h`;
}

export function requestDateOccupied(
  request: AvailabilityRequest,
  others: AvailabilityRequest[],
  blockedDates: Iterable<string> = [],
) {
  const blocked = new Set(blockedDates);
  if (request.eventPayload.date && blocked.has(request.eventPayload.date)) {
    return true;
  }
  return others.some((item) => {
    if (item.id === request.id) return false;
    if (item.locationId !== request.locationId) return false;
    if (item.eventPayload.date !== request.eventPayload.date) return false;
    return (
      item.status === "confirmed" ||
      item.status === "pending_deposit_payment" ||
      item.status === "pending_user_confirm" ||
      item.status === "pending_user_review_proposal"
    );
  });
}

export function isPastRequest(request: AvailabilityRequest, todayIso: string) {
  if (
    request.status === "declined" ||
    request.status === "cancelled" ||
    request.status === "expired"
  ) {
    return true;
  }
  return Boolean(request.eventPayload.date && request.eventPayload.date < todayIso);
}

export function isWaitingRequest(request: AvailabilityRequest) {
  return (
    request.status === "pending_admin_review" ||
    request.status === "pending_user_review_proposal" ||
    request.status === "pending_user_confirm" ||
    request.status === "pending_deposit_payment"
  );
}

export function isConfirmedRequest(request: AvailabilityRequest) {
  return request.status === "confirmed";
}
