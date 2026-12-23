export const PENDING_AVAILABILITY_KEY = "vibeup-pending-availability-v1";

export interface PendingAvailabilityDraft {
  locationId: string;
  date: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  autoSend: boolean;
  savedAt: number;
}

const MAX_AGE_MS = 2 * 60 * 60 * 1000;

export function readPendingAvailabilityDraft(): PendingAvailabilityDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_AVAILABILITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingAvailabilityDraft>;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.locationId !== "string" || !parsed.locationId) return null;
    const savedAt = Number(parsed.savedAt);
    if (!Number.isFinite(savedAt) || Date.now() - savedAt > MAX_AGE_MS) {
      window.localStorage.removeItem(PENDING_AVAILABILITY_KEY);
      return null;
    }
    const guestCount = Number(parsed.guestCount);
    return {
      locationId: parsed.locationId,
      date: typeof parsed.date === "string" ? parsed.date : "",
      startTime:
        typeof parsed.startTime === "string" && parsed.startTime
          ? parsed.startTime
          : "21:00",
      endTime:
        typeof parsed.endTime === "string" && parsed.endTime
          ? parsed.endTime
          : "02:00",
      guestCount:
        Number.isFinite(guestCount) && guestCount >= 1 ? guestCount : 10,
      autoSend: parsed.autoSend === true,
      savedAt,
    };
  } catch {
    return null;
  }
}

export function writePendingAvailabilityDraft(
  draft: Omit<PendingAvailabilityDraft, "savedAt">,
) {
  if (typeof window === "undefined") return;
  const payload: PendingAvailabilityDraft = {
    ...draft,
    savedAt: Date.now(),
  };
  window.localStorage.setItem(PENDING_AVAILABILITY_KEY, JSON.stringify(payload));
}

export function clearPendingAvailabilityDraft() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PENDING_AVAILABILITY_KEY);
}
