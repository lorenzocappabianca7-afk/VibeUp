const KEY_PREFIX = "vibeup-festa-state-v1";

export interface PartyFestaExtra {
  checklist: string[];
  skipped: string[];
  picks: Record<string, { id: string; name: string; price: number }>;
}

function emptyExtra(): PartyFestaExtra {
  return { checklist: [], skipped: [], picks: {} };
}

function storageKey(userId: string) {
  return `${KEY_PREFIX}:${userId || "guest"}`;
}

function readAll(userId: string): Record<string, PartyFestaExtra> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PartyFestaExtra>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(userId: string, value: Record<string, PartyFestaExtra>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(storageKey(userId), JSON.stringify(value));
}

export function readPartyFestaExtra(
  userId: string,
  partyId: string,
): PartyFestaExtra {
  return readAll(userId)[partyId] ?? emptyExtra();
}

export function writePartyFestaExtra(
  userId: string,
  partyId: string,
  extra: PartyFestaExtra,
) {
  const all = readAll(userId);
  all[partyId] = extra;
  writeAll(userId, all);
}

export function togglePartyChecklist(
  userId: string,
  partyId: string,
  itemId: string,
) {
  const extra = readPartyFestaExtra(userId, partyId);
  extra.checklist = extra.checklist.includes(itemId)
    ? extra.checklist.filter((id) => id !== itemId)
    : [...extra.checklist, itemId];
  writePartyFestaExtra(userId, partyId, extra);
  return extra;
}

export function skipPartyService(
  userId: string,
  partyId: string,
  serviceId: string,
) {
  const extra = readPartyFestaExtra(userId, partyId);
  if (!extra.skipped.includes(serviceId)) extra.skipped.push(serviceId);
  writePartyFestaExtra(userId, partyId, extra);
  return extra;
}

export function pickPartyService(
  userId: string,
  partyId: string,
  serviceId: string,
  choice: { id: string; name: string; price: number },
) {
  const extra = readPartyFestaExtra(userId, partyId);
  extra.picks[serviceId] = choice;
  extra.skipped = extra.skipped.filter((id) => id !== serviceId);
  writePartyFestaExtra(userId, partyId, extra);
  return extra;
}
