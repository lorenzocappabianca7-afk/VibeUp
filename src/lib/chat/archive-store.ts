const PREFIX = "vibeup-archived-chats";

function storageKey(userId: string, role: "user" | "provider") {
  return `${PREFIX}:${userId}:${role}`;
}

export function readArchivedConversationIds(
  userId: string,
  role: "user" | "provider",
): string[] {
  if (typeof window === "undefined" || !userId) return [];
  try {
    const raw = window.localStorage.getItem(storageKey(userId, role));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function writeArchivedConversationIds(
  userId: string,
  role: "user" | "provider",
  ids: string[],
) {
  if (typeof window === "undefined" || !userId) return;
  window.localStorage.setItem(storageKey(userId, role), JSON.stringify(ids));
}
