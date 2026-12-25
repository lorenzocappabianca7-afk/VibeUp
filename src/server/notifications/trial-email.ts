import type { AvailabilityRequest } from "@/types/availability-request";

/** Trial requests may email only the same account that is both guest and manager. */
export function trialEmailAllowed(
  request: AvailabilityRequest,
  to: string | null | undefined,
): boolean {
  if (!request.eventPayload.trial) return true;
  const allowed = request.requesterEmail?.trim().toLowerCase() ?? "";
  const recipient = to?.trim().toLowerCase() ?? "";
  return Boolean(allowed && recipient && allowed === recipient);
}
