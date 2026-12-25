export type ChatRequestEventKind =
  | "request"
  | "proposal"
  | "accepted"
  | "declined"
  | "confirmed"
  | "rejected_proposal"
  | "cancelled";

export interface ChatProposalSlot {
  date: string;
  time?: string;
  endTime?: string;
  note?: string;
}

export interface ChatRequestEvent {
  kind: ChatRequestEventKind;
  requestId: string;
  locationName: string;
  originalDate?: string;
  originalTime?: string;
  originalEndTime?: string;
  proposedSlots?: ChatProposalSlot[];
  guestCount?: number;
  price?: number | null;
  originalPrice?: number | null;
  note?: string | null;
  selectedDate?: string;
  selectedTime?: string;
  selectedEndTime?: string;
}

export function parseChatRequestEvent(
  value: unknown,
): ChatRequestEvent | undefined {
  if (!value || typeof value !== "object") return undefined;
  const row = value as Record<string, unknown>;
  const kind = row.kind;
  if (
    kind !== "request" &&
    kind !== "proposal" &&
    kind !== "accepted" &&
    kind !== "declined" &&
    kind !== "confirmed" &&
    kind !== "rejected_proposal" &&
    kind !== "cancelled"
  ) {
    return undefined;
  }
  if (typeof row.requestId !== "string" || typeof row.locationName !== "string") {
    return undefined;
  }
  return value as ChatRequestEvent;
}

export function formatChatEventDay(iso?: string) {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "long",
  }).format(new Date(year, month - 1, day));
}

export function formatChatEventTime(time?: string, endTime?: string) {
  if (time && endTime) return `${time} – ${endTime}`;
  return time || "";
}

export function formatChatEventPrice(price?: number | null) {
  if (typeof price !== "number" || !Number.isFinite(price)) return "";
  return `${Math.round(price)} €`;
}
