"use client";

import {
  notifyNewChatMessage,
} from "@/lib/browser-notifications";
import {
  readArchivedConversationIds,
  writeArchivedConversationIds,
} from "@/lib/chat/archive-store";
import type { ChatRequestEvent } from "@/lib/chat/request-events";
import { useAppState } from "@/context/app-state-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { useInboxBadge } from "@/context/inbox-badge-context";
import { normalizeUserSettings } from "@/types/user-settings";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ChatPeerKind = "vendor" | "ai";

/** WhatsApp-like receipt: sent → delivered → read */
export type ChatDeliveryStatus = "sent" | "delivered" | "read";

export interface ChatMessage {
  id: string;
  conversationId: string;
  sender: "me" | "them";
  body: string;
  createdAt: string;
  /** Only meaningful for outgoing (`me`) messages. */
  status?: ChatDeliveryStatus;
  event?: ChatRequestEvent;
}

export type ChatPartyStatus =
  | "pending"
  | "accepted"
  | "proposal"
  | "confirmed"
  | "declined";

export interface ChatConversation {
  id: string;
  title: string;
  preview: string;
  kind: ChatPeerKind;
  updatedAt: string;
  unreadCount: number;
  /** Peer profile photo (vendor / AI). */
  avatarUrl?: string;
  locationId?: string;
  serviceId?: string;
  peerSubtitle?: string;
  partyTitle?: string;
  partyDate?: string;
  partyStatus?: ChatPartyStatus;
  requestId?: string;
  requestStatus?: string;
  guestCount?: number;
  startTime?: string;
  endTime?: string;
  viewerRole?: "user" | "provider";
}

interface ChatContextValue {
  conversations: ChatConversation[];
  getMessages: (conversationId: string) => ChatMessage[];
  openConversationId: string | null;
  openConversation: (id: string) => void;
  closeConversation: () => void;
  sendMessage: (
    conversationId: string,
    body: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  markAllConversationsRead: () => void;
  /** Open or create an in-app vendor thread (Supabase). */
  startVendorConversation: (input: {
    displayName: string;
    locationId?: string;
    serviceId?: string;
    category?: string;
  }) => Promise<{ ok: true; conversationId: string } | { ok: false; error: string }>;
  openRequestConversation: (
    requestId: string,
  ) => Promise<{ ok: true; conversationId: string } | { ok: false; error: string }>;
  archivedConversationIds: string[];
  archiveConversation: (conversationId: string) => void;
  unarchiveConversation: (conversationId: string) => void;
  cloudChatEnabled: boolean;
}

const ChatContext = createContext<ChatContextValue | null>(null);

const STORAGE_KEY_PREFIX = "vibeup-chat-v1";
const LEGACY_STORAGE_KEY = "vibeup-chat-v1";
const MAX_MESSAGES_PER_THREAD = 80;
/** Cap pending auto-reply / delivery timers during long chat spam. */
const MAX_PENDING_REPLY_TIMERS = 24;

function chatStorageKey(userId: string) {
  return `${STORAGE_KEY_PREFIX}:${userId}`;
}

const SEED_CONVERSATION_IDS = new Set([
  "msg-villa-aurora",
  "msg-dj-marco",
  "msg-ai",
]);

function stripSeedChat(
  conversations: ChatConversation[],
  messagesById: Record<string, ChatMessage[]>,
) {
  const nextConversations = conversations.filter(
    (item) => !SEED_CONVERSATION_IDS.has(item.id),
  );
  const nextMessages: Record<string, ChatMessage[]> = {};
  for (const [id, list] of Object.entries(messagesById)) {
    if (SEED_CONVERSATION_IDS.has(id)) continue;
    nextMessages[id] = list;
  }
  return { conversations: nextConversations, messagesById: nextMessages };
}

const SEED_AVATARS: Record<string, string> = {
  "msg-villa-aurora":
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop&q=80",
  "msg-dj-marco":
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&q=80",
};

const SEED_CONVERSATIONS: ChatConversation[] = [
  {
    id: "msg-villa-aurora",
    title: "Villa Aurora",
    preview: "Ciao! Abbiamo disponibilità per la data richiesta.",
    kind: "vendor",
    updatedAt: new Date(Date.now() - 2 * 60_000).toISOString(),
    unreadCount: 1,
    avatarUrl: SEED_AVATARS["msg-villa-aurora"],
  },
  {
    id: "msg-dj-marco",
    title: "DJ Marco Beats",
    preview: "Posso preparare una playlist per compleanno o laurea.",
    kind: "vendor",
    updatedAt: new Date(Date.now() - 60 * 60_000).toISOString(),
    unreadCount: 1,
    avatarUrl: SEED_AVATARS["msg-dj-marco"],
  },
  {
    id: "msg-ai",
    title: "Assistente IA VibeUp",
    preview: "Ho trovato 3 servizi esterni adatti al tuo evento.",
    kind: "ai",
    updatedAt: new Date(Date.now() - 24 * 60 * 60_000).toISOString(),
    unreadCount: 0,
  },
];

const SEED_MESSAGES: Record<string, ChatMessage[]> = {
  "msg-villa-aurora": [
    {
      id: "va-1",
      conversationId: "msg-villa-aurora",
      sender: "me",
      body: "Ciao! Vorrei un preventivo per sabato 18.",
      createdAt: new Date(Date.now() - 10 * 60_000).toISOString(),
      status: "read",
    },
    {
      id: "va-2",
      conversationId: "msg-villa-aurora",
      sender: "them",
      body: "Ciao! Abbiamo disponibilità per la data richiesta.",
      createdAt: new Date(Date.now() - 2 * 60_000).toISOString(),
    },
  ],
  "msg-dj-marco": [
    {
      id: "dj-1",
      conversationId: "msg-dj-marco",
      sender: "them",
      body: "Posso preparare una playlist per compleanno o laurea.",
      createdAt: new Date(Date.now() - 60 * 60_000).toISOString(),
    },
  ],
  "msg-ai": [
    {
      id: "ai-1",
      conversationId: "msg-ai",
      sender: "them",
      body: "Ho trovato 3 servizi esterni adatti al tuo evento. Vuoi che te li elenchi?",
      createdAt: new Date(Date.now() - 24 * 60 * 60_000).toISOString(),
    },
  ],
};

const AUTO_REPLIES: Record<string, string[]> = {
  "msg-villa-aurora": [
    "Perfetto, ti mando il preventivo entro oggi.",
    "Quanti ospiti prevedi circa?",
    "Sì, possiamo includere anche l'area esterna.",
  ],
  "msg-dj-marco": [
    "Ottimo, che genere preferisci per l'inizio serata?",
    "Posso portarmi anche luci LED se ti serve.",
    "Dimmi budget e orario e ti preparo un'offerta.",
  ],
  "msg-ai": [
    "Ecco tre opzioni in zona: un DJ, un fotografo e un servizio decorazioni.",
    "Posso confrontare i prezzi medi per la tua data.",
    "Se vuoi, ti aiuto a scrivere un messaggio ai fornitori.",
  ],
};

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeMessage(message: ChatMessage): ChatMessage {
  if (message.sender !== "me") return message;
  return {
    ...message,
    status: message.status ?? "read",
  };
}

function normalizeMessagesById(
  messagesById: Record<string, ChatMessage[]>,
): Record<string, ChatMessage[]> {
  const next: Record<string, ChatMessage[]> = {};
  for (const [id, list] of Object.entries(messagesById)) {
    next[id] = list.map(normalizeMessage);
  }
  return next;
}

function trimMessagesById(
  messagesById: Record<string, ChatMessage[]>,
): Record<string, ChatMessage[]> {
  const next: Record<string, ChatMessage[]> = {};
  for (const [id, list] of Object.entries(messagesById)) {
    next[id] =
      list.length > MAX_MESSAGES_PER_THREAD
        ? list.slice(-MAX_MESSAGES_PER_THREAD)
        : list;
  }
  return next;
}

function normalizeConversations(
  conversations: ChatConversation[],
): ChatConversation[] {
  const seedById = new Map(SEED_CONVERSATIONS.map((item) => [item.id, item]));
  return conversations.map((item) => {
    const seed = seedById.get(item.id);
    return {
      ...item,
      avatarUrl:
        item.avatarUrl ||
        seed?.avatarUrl ||
        SEED_AVATARS[item.id] ||
        undefined,
    };
  });
}

function readStoredChat(userId: string): {
  conversations: ChatConversation[];
  messagesById: Record<string, ChatMessage[]>;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const scoped = window.localStorage.getItem(chatStorageKey(userId));
    const raw =
      scoped ??
      // One-time migrate legacy unscoped transcript into the active user.
      (userId ? window.localStorage.getItem(LEGACY_STORAGE_KEY) : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      conversations?: ChatConversation[];
      messagesById?: Record<string, ChatMessage[]>;
    };
    if (!Array.isArray(parsed.conversations) || !parsed.messagesById) {
      return null;
    }
    if (!scoped && raw) {
      try {
        window.localStorage.setItem(chatStorageKey(userId), raw);
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // ignore migrate failure
      }
    }
    return {
      conversations: normalizeConversations(parsed.conversations),
      messagesById: trimMessagesById(normalizeMessagesById(parsed.messagesById)),
    };
  } catch {
    return null;
  }
}

function writeStoredChat(
  userId: string,
  conversations: ChatConversation[],
  messagesById: Record<string, ChatMessage[]>,
) {
  if (typeof window === "undefined") return;
  const key = chatStorageKey(userId);
  const payload = JSON.stringify({
    conversations,
    messagesById: trimMessagesById(messagesById),
  });
  try {
    window.localStorage.setItem(key, payload);
  } catch {
    // Quota: drop oldest half of each thread and retry once.
    try {
      const trimmed: Record<string, ChatMessage[]> = {};
      for (const [id, list] of Object.entries(messagesById)) {
        trimmed[id] = list.slice(-Math.max(20, Math.floor(list.length / 2)));
      }
      window.localStorage.setItem(
        key,
        JSON.stringify({ conversations, messagesById: trimmed }),
      );
    } catch {
      // private mode / hard quota — keep working in memory
    }
  }
}

function formatPreviewTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return "ora";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min fa`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} ore fa`;
  return "Ieri";
}

export function formatInboxTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startThat = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.round(
    (startToday.getTime() - startThat.getTime()) / 86_400_000,
  );
  if (dayDiff <= 0) {
    return new Intl.DateTimeFormat("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
  if (dayDiff === 1) return "ieri";
  if (dayDiff < 7) {
    return new Intl.DateTimeFormat("it-IT", { weekday: "short" })
      .format(date)
      .replace(".", "");
  }
  return new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatChatTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export { formatPreviewTime };

export function ChatProvider({ children }: { children: ReactNode }) {
  const { currentUser, isGuest, isBusinessUser } = useAppState();
  const chatAsRole = isBusinessUser ? "provider" : "user";
  const { isDemoMode } = useDemoMode();
  const { syncUnreadMessages } = useInboxBadge();
  const pushEnabled = normalizeUserSettings(currentUser.settings).notifications
    .pushEnabled;
  const userId = currentUser.id;
  const cloudChatEnabled =
    currentUser.authProvider === "supabase" && !isGuest;

  const [archivedConversationIds, setArchivedConversationIds] = useState<
    string[]
  >(() => readArchivedConversationIds(userId, chatAsRole));
  const [conversations, setConversations] = useState<ChatConversation[]>(() => {
    if (typeof window === "undefined") {
      return isDemoMode ? SEED_CONVERSATIONS : [];
    }
    const stored = readStoredChat(userId);
    if (isDemoMode) return stored?.conversations ?? SEED_CONVERSATIONS;
    return stripSeedChat(
      stored?.conversations ?? [],
      stored?.messagesById ?? {},
    ).conversations;
  });
  const [messagesById, setMessagesById] = useState<
    Record<string, ChatMessage[]>
  >(() => {
    if (typeof window === "undefined") {
      return isDemoMode ? SEED_MESSAGES : {};
    }
    const stored = readStoredChat(userId);
    if (isDemoMode) return stored?.messagesById ?? SEED_MESSAGES;
    return stripSeedChat(
      stored?.conversations ?? [],
      stored?.messagesById ?? {},
    ).messagesById;
  });
  const [openConversationId, setOpenConversationId] = useState<string | null>(
    null,
  );

  const openConversationIdRef = useRef(openConversationId);
  const pushEnabledRef = useRef(pushEnabled);
  const replyTimers = useRef<number[]>([]);
  const skipFirstPersistRef = useRef(true);
  const chatUserIdRef = useRef(userId);
  const chatAsRoleRef = useRef(chatAsRole);
  const conversationsRef = useRef(conversations);
  const messagesByIdRef = useRef(messagesById);

  useEffect(() => {
    openConversationIdRef.current = openConversationId;
  }, [openConversationId]);

  useEffect(() => {
    pushEnabledRef.current = pushEnabled;
  }, [pushEnabled]);

  useEffect(() => {
    conversationsRef.current = conversations;
    messagesByIdRef.current = messagesById;
  }, [conversations, messagesById]);

  // Reload transcript when the signed-in account changes.
  useEffect(() => {
    if (chatUserIdRef.current === userId) return;
    const previousId = chatUserIdRef.current;
    writeStoredChat(
      previousId,
      conversationsRef.current,
      messagesByIdRef.current,
    );
    chatUserIdRef.current = userId;
    for (const timer of replyTimers.current) {
      window.clearTimeout(timer);
    }
    replyTimers.current = [];
    skipFirstPersistRef.current = true;
    setOpenConversationId(null);
    const stored = readStoredChat(userId);
    if (isDemoMode) {
      setConversations(stored?.conversations ?? SEED_CONVERSATIONS);
      setMessagesById(stored?.messagesById ?? SEED_MESSAGES);
      return;
    }
    const cleaned = stripSeedChat(
      stored?.conversations ?? [],
      stored?.messagesById ?? {},
    );
    setConversations(cleaned.conversations);
    setMessagesById(cleaned.messagesById);
  }, [isDemoMode, userId]);

  useEffect(() => {
    if (chatAsRoleRef.current === chatAsRole) return;
    chatAsRoleRef.current = chatAsRole;
    setOpenConversationId(null);
    setConversations([]);
    setMessagesById({});
  }, [chatAsRole]);

  useEffect(() => {
    if (isDemoMode) return;
    setConversations((prev) => {
      const cleaned = stripSeedChat(prev, messagesByIdRef.current);
      return cleaned.conversations.length === prev.length
        ? prev
        : cleaned.conversations;
    });
    setMessagesById((prev) => stripSeedChat([], prev).messagesById);
  }, [isDemoMode]);

  useEffect(() => {
    if (skipFirstPersistRef.current) {
      skipFirstPersistRef.current = false;
      return;
    }
    writeStoredChat(userId, conversations, messagesById);
  }, [conversations, messagesById, userId]);

  useEffect(() => {
    setArchivedConversationIds(readArchivedConversationIds(userId, chatAsRole));
  }, [chatAsRole, userId]);

  useEffect(() => {
    const archived = new Set(archivedConversationIds);
    const total = conversations.reduce(
      (sum, item) => (archived.has(item.id) ? sum : sum + item.unreadCount),
      0,
    );
    syncUnreadMessages(total);
  }, [archivedConversationIds, conversations, syncUnreadMessages]);

  useEffect(() => {
    if (!cloudChatEnabled) return;

    let cancelled = false;

    async function refreshInbox() {
      const response = await fetch(
        `/api/chat/conversations?asRole=${chatAsRole}`,
        {
          credentials: "same-origin",
        },
      );
      if (!response.ok) return;
      const payload = (await response.json().catch(() => null)) as {
        conversations?: Array<
          ChatConversation & {
            unreadCount?: number;
          }
        >;
      } | null;
      if (cancelled || !payload?.conversations) return;
      const remote = payload.conversations.map((item) => ({
        id: item.id,
        title: item.title,
        preview: item.preview,
        kind: "vendor" as const,
        updatedAt: item.updatedAt,
        unreadCount: item.unreadCount ?? 0,
        avatarUrl: item.avatarUrl,
        locationId: item.locationId,
        serviceId: item.serviceId,
        peerSubtitle: item.peerSubtitle,
        partyTitle: item.partyTitle,
        partyDate: item.partyDate,
        partyStatus: item.partyStatus,
        requestId: item.requestId,
        requestStatus: item.requestStatus,
        guestCount: item.guestCount,
        startTime: item.startTime,
        endTime: item.endTime,
        viewerRole: item.viewerRole,
      }));
      setConversations((prev) => {
        const seedOnly = isDemoMode
          ? prev.filter((item) => item.id.startsWith("msg-"))
          : [];
        const byId = new Map<string, ChatConversation>();
        for (const item of seedOnly) byId.set(item.id, item);
        for (const item of remote) {
          const previous = prev.find((entry) => entry.id === item.id);
          const viewing = openConversationIdRef.current === item.id;
          byId.set(item.id, {
            ...item,
            unreadCount: viewing ? 0 : item.unreadCount,
            avatarUrl: item.avatarUrl || previous?.avatarUrl,
          });
        }
        return Array.from(byId.values()).sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
      });
    }

    void refreshInbox();
    const timer = window.setInterval(() => {
      void refreshInbox();
    }, 4000);
    const onRefresh = () => {
      void refreshInbox();
    };
    window.addEventListener("vibeup-chat-refresh", onRefresh);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("vibeup-chat-refresh", onRefresh);
    };
  }, [chatAsRole, cloudChatEnabled, isDemoMode, userId]);

  useEffect(() => {
    if (!cloudChatEnabled || !openConversationId) return;
    if (openConversationId.startsWith("msg-")) return;

    let cancelled = false;

    async function refreshThread() {
      const response = await fetch(
        `/api/chat/messages?conversationId=${encodeURIComponent(openConversationId!)}&asRole=${chatAsRole}`,
        { credentials: "same-origin" },
      );
      if (!response.ok) return;
      const payload = (await response.json().catch(() => null)) as {
        messages?: ChatMessage[];
      } | null;
      if (cancelled || !payload?.messages) return;
      setMessagesById((prev) => {
        const remote = payload.messages ?? [];
        const local = prev[openConversationId!] ?? [];
        const pending = local.filter(
          (item) =>
            item.id.startsWith("out-") &&
            !remote.some(
              (remoteItem) =>
                remoteItem.sender === "me" && remoteItem.body === item.body,
            ),
        );
        return {
          ...prev,
          [openConversationId!]: [...remote, ...pending],
        };
      });
    }

    void refreshThread();
    const timer = window.setInterval(() => {
      void refreshThread();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [chatAsRole, cloudChatEnabled, openConversationId]);

  useEffect(() => {
    return () => {
      for (const timer of replyTimers.current) {
        window.clearTimeout(timer);
      }
      replyTimers.current = [];
    };
  }, []);

  const releaseTimer = useCallback((timer: number) => {
    replyTimers.current = replyTimers.current.filter((id) => id !== timer);
  }, []);

  const trackTimer = useCallback((timer: number) => {
    while (replyTimers.current.length >= MAX_PENDING_REPLY_TIMERS) {
      const oldest = replyTimers.current.shift();
      if (oldest != null) window.clearTimeout(oldest);
    }
    replyTimers.current.push(timer);
  }, []);

  const getMessages = useCallback(
    (conversationId: string) => messagesById[conversationId] ?? [],
    [messagesById],
  );

  const openConversation = useCallback((id: string) => {
    setOpenConversationId(id);
    setConversations((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, unreadCount: 0 } : item,
      ),
    );
  }, []);

  const closeConversation = useCallback(() => {
    setOpenConversationId(null);
  }, []);

  const archiveConversation = useCallback(
    (conversationId: string) => {
      setArchivedConversationIds((prev) => {
        const next = prev.includes(conversationId)
          ? prev
          : [...prev, conversationId];
        writeArchivedConversationIds(userId, chatAsRole, next);
        return next;
      });
      setOpenConversationId((current) =>
        current === conversationId ? null : current,
      );
    },
    [chatAsRole, userId],
  );

  const unarchiveConversation = useCallback(
    (conversationId: string) => {
      setArchivedConversationIds((prev) => {
        const next = prev.filter((id) => id !== conversationId);
        writeArchivedConversationIds(userId, chatAsRole, next);
        return next;
      });
    },
    [chatAsRole, userId],
  );

  const markAllConversationsRead = useCallback(() => {
    setConversations((prev) =>
      prev.map((item) =>
        item.unreadCount === 0 ? item : { ...item, unreadCount: 0 },
      ),
    );
  }, []);

  const receiveIncoming = useCallback((conversationId: string, body: string) => {
    const createdAt = new Date().toISOString();
    const message: ChatMessage = {
      id: uid("in"),
      conversationId,
      sender: "them",
      body,
      createdAt,
    };

    let title = "Nuovo messaggio";
    setMessagesById((prev) => {
      const existing = prev[conversationId] ?? [];
      // Peer replied → they have read our outgoing messages.
      const marked = existing.map((item) =>
        item.sender === "me" && item.status !== "read"
          ? { ...item, status: "read" as const }
          : item,
      );
      const next = [...marked, message];
      return {
        ...prev,
        [conversationId]:
          next.length > MAX_MESSAGES_PER_THREAD
            ? next.slice(-MAX_MESSAGES_PER_THREAD)
            : next,
      };
    });

    setConversations((prev) => {
      const viewing = openConversationIdRef.current === conversationId;
      const next = prev
        .map((item) => {
          if (item.id !== conversationId) return item;
          title = item.title;
          return {
            ...item,
            preview: body,
            updatedAt: createdAt,
            unreadCount: viewing ? 0 : item.unreadCount + 1,
          };
        })
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
      return next;
    });

    const viewing = openConversationIdRef.current === conversationId;
    if (!viewing) {
      notifyNewChatMessage({
        pushEnabled: pushEnabledRef.current,
        title,
        body,
        tag: `vibeup-chat-${conversationId}`,
      });
    }
  }, []);

  const sendMessage = useCallback(
    async (conversationId: string, rawBody: string) => {
      const body = rawBody.trim();
      if (!body) return { ok: false as const, error: "Scrivi un messaggio." };

      const createdAt = new Date().toISOString();
      const messageId = uid("out");
      const message: ChatMessage = {
        id: messageId,
        conversationId,
        sender: "me",
        body,
        createdAt,
        status: "sent",
      };

      setMessagesById((prev) => {
        const list = [...(prev[conversationId] ?? []), message];
        return {
          ...prev,
          [conversationId]:
            list.length > MAX_MESSAGES_PER_THREAD
              ? list.slice(-MAX_MESSAGES_PER_THREAD)
              : list,
        };
      });

      setConversations((prev) =>
        prev
          .map((item) =>
            item.id === conversationId
              ? {
                  ...item,
                  preview: body,
                  updatedAt: createdAt,
                  unreadCount: 0,
                }
              : item,
          )
          .sort(
            (a, b) =>
              new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
          ),
      );

      const isCloudThread =
        cloudChatEnabled && !conversationId.startsWith("msg-");

      if (isCloudThread) {
        try {
          const response = await fetch("/api/chat/messages", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ conversationId, body, asRole: chatAsRole }),
          });
          const payload = (await response.json().catch(() => null)) as {
            message?: ChatMessage;
            error?: string;
          } | null;
          if (!response.ok || !payload?.message) {
            setMessagesById((prev) => ({
              ...prev,
              [conversationId]: (prev[conversationId] ?? []).filter(
                (item) => item.id !== messageId,
              ),
            }));
            return {
              ok: false as const,
              error: payload?.error ?? "Invio messaggio fallito. Riprova.",
            };
          }
          setMessagesById((prev) => {
            const list = prev[conversationId] ?? [];
            return {
              ...prev,
              [conversationId]: list.map((item) =>
                item.id === messageId
                  ? { ...payload.message!, status: "delivered" }
                  : item,
              ),
            };
          });
          return { ok: true as const };
        } catch {
          setMessagesById((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] ?? []).filter(
              (item) => item.id !== messageId,
            ),
          }));
          return {
            ok: false as const,
            error: "Invio messaggio fallito. Controlla la connessione e riprova.",
          };
        }
      }

      const deliveredTimer = window.setTimeout(() => {
        releaseTimer(deliveredTimer);
        setMessagesById((prev) => {
          const list = prev[conversationId];
          if (!list) return prev;
          return {
            ...prev,
            [conversationId]: list.map((item) =>
              item.id === messageId && item.status === "sent"
                ? { ...item, status: "delivered" as const }
                : item,
            ),
          };
        });
      }, 700 + Math.floor(Math.random() * 500));
      trackTimer(deliveredTimer);

      const replies = AUTO_REPLIES[conversationId] ?? [
        "Grazie! Ti rispondo a breve.",
      ];
      const reply = replies[Math.floor(Math.random() * replies.length)]!;
      const delay = 1800 + Math.floor(Math.random() * 2200);
      const timer = window.setTimeout(() => {
        releaseTimer(timer);
        receiveIncoming(conversationId, reply);
      }, delay);
      trackTimer(timer);
      return { ok: true as const };
    },
    [chatAsRole, cloudChatEnabled, receiveIncoming, releaseTimer, trackTimer],
  );

  const startVendorConversation = useCallback(
    async (input: {
      displayName: string;
      locationId?: string;
      serviceId?: string;
      category?: string;
    }) => {
      if (!cloudChatEnabled) {
        return {
          ok: false as const,
          error: "Accedi con un account VibeUp per messaggiare i fornitori.",
        };
      }

      try {
        const response = await fetch("/api/chat/conversations", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const payload = (await response.json().catch(() => null)) as {
          conversationId?: string;
          error?: string;
        } | null;
        if (!response.ok || !payload?.conversationId) {
          return {
            ok: false as const,
            error: payload?.error ?? "Impossibile aprire la chat.",
          };
        }

        const conversationId = payload.conversationId;
        setConversations((prev) => {
          if (prev.some((item) => item.id === conversationId)) return prev;
          return [
            {
              id: conversationId,
              title: input.displayName,
              preview: "Nuova conversazione",
              kind: "vendor",
              updatedAt: new Date().toISOString(),
              unreadCount: 0,
            },
            ...prev,
          ];
        });
        setOpenConversationId(conversationId);
        return { ok: true as const, conversationId };
      } catch {
        return {
          ok: false as const,
          error: "Connessione chat non disponibile.",
        };
      }
    },
    [cloudChatEnabled],
  );

  const openRequestConversation = useCallback(
    async (requestId: string) => {
      if (!cloudChatEnabled) {
        return {
          ok: false as const,
          error: "Accedi per scrivere al ragazzo.",
        };
      }
      try {
        const response = await fetch("/api/chat/conversations", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requestId }),
        });
        const payload = (await response.json().catch(() => null)) as {
          conversationId?: string;
          error?: string;
        } | null;
        if (!response.ok || !payload?.conversationId) {
          return {
            ok: false as const,
            error: payload?.error ?? "Impossibile aprire la chat.",
          };
        }
        const conversationId = payload.conversationId;
        setOpenConversationId(conversationId);
        return { ok: true as const, conversationId };
      } catch {
        return {
          ok: false as const,
          error: "Connessione chat non disponibile.",
        };
      }
    },
    [cloudChatEnabled],
  );

  const value = useMemo(
    () => ({
      conversations,
      getMessages,
      openConversationId,
      openConversation,
      closeConversation,
      sendMessage,
      markAllConversationsRead,
      startVendorConversation,
      openRequestConversation,
      archivedConversationIds,
      archiveConversation,
      unarchiveConversation,
      cloudChatEnabled,
    }),
    [
      conversations,
      getMessages,
      openConversationId,
      openConversation,
      closeConversation,
      sendMessage,
      markAllConversationsRead,
      startVendorConversation,
      openRequestConversation,
      archivedConversationIds,
      archiveConversation,
      unarchiveConversation,
      cloudChatEnabled,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChat must be used within ChatProvider");
  }
  return context;
}
