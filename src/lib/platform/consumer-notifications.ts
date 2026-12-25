import { CONFIRMATION_REMINDER_WINDOW_MS } from "@/lib/availability/confirmation-deadline";
import { formatLongDate } from "@/lib/locale/format";
import { translate } from "@/lib/locale/translate";
import type { AvailabilityRequest } from "@/types/availability-request";

export type ConsumerNotificationKind =
  | "request_sent"
  | "accepted"
  | "proposal"
  | "declined"
  | "confirmed"
  | "reminder"
  | "message"
  | "other";

export type ConsumerNotification = {
  id: string;
  title: string;
  body: string;
  timeLabel: string;
  requestId?: string;
  conversationId?: string;
  kind: ConsumerNotificationKind;
  createdAt: string;
};

function formatRelative(iso: string, locale: "it" | "en") {
  const stamp = Date.parse(iso);
  if (!Number.isFinite(stamp)) return "";
  const diff = Date.now() - stamp;
  if (diff < 60_000) return translate(locale, "Ora");
  if (diff < 3_600_000) {
    return translate(locale, "{n} min fa").replaceAll(
      "{n}",
      String(Math.floor(diff / 60_000)),
    );
  }
  if (diff < 86_400_000) {
    return translate(locale, "{n} ore fa").replaceAll(
      "{n}",
      String(Math.floor(diff / 3_600_000)),
    );
  }
  return formatLongDate(locale, iso);
}

function requestNotification(
  request: AvailabilityRequest,
  locale: "it" | "en",
): ConsumerNotification | null {
  const body = `${request.eventPayload.title} · ${request.locationName}`;
  if (request.status === "pending_manager") {
    return {
      id: `req-${request.id}-sent`,
      title: translate(locale, "Richiesta inviata"),
      body,
      timeLabel: formatRelative(request.createdAt, locale),
      requestId: request.id,
      kind: "request_sent",
      createdAt: request.createdAt,
    };
  }
  if (request.status === "pending_user_confirm") {
    return {
      id: `req-${request.id}-accepted`,
      title: translate(locale, "Richiesta accettata"),
      body,
      timeLabel: formatRelative(request.updatedAt, locale),
      requestId: request.id,
      kind: "accepted",
      createdAt: request.updatedAt,
    };
  }
  if (request.status === "pending_user_review_proposal") {
    return {
      id: `req-${request.id}-proposal`,
      title: translate(locale, "Il locale ti ha proposto una modifica"),
      body,
      timeLabel: formatRelative(request.updatedAt, locale),
      requestId: request.id,
      kind: "proposal",
      createdAt: request.updatedAt,
    };
  }
  if (request.status === "declined" || request.status === "expired") {
    return {
      id: `req-${request.id}-declined`,
      title: translate(locale, "Richiesta rifiutata"),
      body,
      timeLabel: formatRelative(request.updatedAt, locale),
      requestId: request.id,
      kind: "declined",
      createdAt: request.updatedAt,
    };
  }
  if (request.status === "confirmed") {
    return {
      id: `req-${request.id}-confirmed`,
      title: translate(locale, "Festa confermata"),
      body,
      timeLabel: formatRelative(request.updatedAt, locale),
      requestId: request.id,
      kind: "confirmed",
      createdAt: request.updatedAt,
    };
  }
  return null;
}

export function buildConsumerNotifications(input: {
  requests: AvailabilityRequest[];
  userId: string;
  locale: "it" | "en";
  conversations?: Array<{
    id: string;
    title: string;
    preview: string;
    unreadCount: number;
    updatedAt: string;
    requestId?: string;
    viewerRole?: "user" | "provider";
  }>;
}): ConsumerNotification[] {
  const items: ConsumerNotification[] = [];
  const now = Date.now();

  for (const request of input.requests) {
    if (request.requesterUserId !== input.userId) continue;
    const open =
      request.status === "pending_manager" ||
      request.status === "pending_user_confirm" ||
      request.status === "pending_user_review_proposal" ||
      request.status === "pending_deposit_payment" ||
      request.status === "pending_admin_review";
    const updatedAt = Date.parse(request.updatedAt);
    const recent =
      Number.isFinite(updatedAt) && now - updatedAt <= 2 * 24 * 60 * 60 * 1000;
    if (!open && !recent) continue;
    const item = requestNotification(request, input.locale);
    if (item) items.push(item);

    if (
      (request.status === "pending_user_confirm" ||
        request.status === "pending_user_review_proposal") &&
      request.confirmationDeadline
    ) {
      const deadline = Date.parse(request.confirmationDeadline);
      if (
        Number.isFinite(deadline) &&
        deadline > now &&
        deadline - now <= CONFIRMATION_REMINDER_WINDOW_MS
      ) {
        items.push({
          id: `req-${request.id}-reminder`,
          title: translate(input.locale, "Promemoria: conferma la festa"),
          body: `${request.eventPayload.title} · ${request.locationName}`,
          timeLabel: formatRelative(request.confirmationDeadline, input.locale),
          requestId: request.id,
          kind: "reminder",
          createdAt: request.updatedAt,
        });
      }
    }
  }

  for (const conversation of input.conversations ?? []) {
    if (conversation.unreadCount <= 0) continue;
    if (conversation.viewerRole === "provider") continue;
    items.push({
      id: `msg-${conversation.id}-${conversation.updatedAt}`,
      title: translate(input.locale, "Nuovo messaggio del locale"),
      body: `${conversation.title}: ${conversation.preview}`,
      timeLabel: formatRelative(conversation.updatedAt, input.locale),
      requestId: conversation.requestId,
      conversationId: conversation.id,
      kind: "message",
      createdAt: conversation.updatedAt,
    });
  }

  return items.sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

const SEEN_KEY_PREFIX = "vibeup-seen-notifications:";

export function readSeenNotificationIds(userId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${SEEN_KEY_PREFIX}${userId}`);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function writeSeenNotificationIds(userId: string, ids: string[]) {
  try {
    window.localStorage.setItem(
      `${SEEN_KEY_PREFIX}${userId}`,
      JSON.stringify(ids.slice(-200)),
    );
  } catch {
    // ignore quota / private mode
  }
}
