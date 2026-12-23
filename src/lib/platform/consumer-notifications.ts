import { getRequestStatusShortLabel } from "@/lib/availability/request-status-display";
import { formatLongDate } from "@/lib/locale/format";
import { translate } from "@/lib/locale/translate";
import type { AvailabilityRequest } from "@/types/availability-request";
import type { ProfileCommunication } from "@/types/profile-communication";

export type ConsumerNotification = {
  id: string;
  title: string;
  body: string;
  timeLabel: string;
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

export function buildConsumerNotifications(input: {
  requests: AvailabilityRequest[];
  communications: ProfileCommunication[];
  userId: string;
  locale: "it" | "en";
}): ConsumerNotification[] {
  const items: ConsumerNotification[] = [];

  for (const request of input.requests) {
    if (request.requesterUserId !== input.userId) continue;
    if (
      request.status !== "pending_user_confirm" &&
      request.status !== "pending_user_review_proposal" &&
      request.status !== "declined" &&
      request.status !== "expired" &&
      request.status !== "confirmed"
    ) {
      continue;
    }
    items.push({
      id: `req-${request.id}`,
      title: getRequestStatusShortLabel(
        request.status,
        request.confirmationDeadline,
      ),
      body: `${request.eventPayload.title} · ${request.locationName}`,
      timeLabel: formatRelative(request.updatedAt, input.locale),
    });
  }

  for (const item of input.communications) {
    if (item.kind === "deposit_policy" || item.kind === "deposit_reminder") {
      continue;
    }
    items.push({
      id: item.id,
      title: item.title,
      body: item.body,
      timeLabel: formatRelative(item.createdAt, input.locale),
    });
  }

  return items;
}
