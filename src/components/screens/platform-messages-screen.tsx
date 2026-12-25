"use client";

import { PlatformEmptyState } from "@/components/platform/empty-state";
import { PlatformPageHeader } from "@/components/platform/page-header";
import { SafeImage } from "@/components/ui/safe-image";
import {
  formatChatTime,
  formatInboxTime,
  useChat,
  type ChatConversation,
  type ChatMessage,
  type ChatPartyStatus,
} from "@/context/chat-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { parseIsoDate } from "@/lib/calendar-date";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight, MessageCircle } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

function initialsFromName(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function partyStatusLabel(status?: ChatPartyStatus) {
  if (status === "confirmed") return "Confermata";
  if (status === "accepted") return "Accettata";
  if (status === "proposal") return "Proposta";
  if (status === "declined") return "Rifiutata";
  return "In attesa";
}

function formatPartyDay(iso?: string) {
  if (!iso) return "";
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "long",
  }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
}

function formatGroupDate(iso?: string) {
  if (!iso) return "";
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "short",
  })
    .format(new Date(parsed.year, parsed.month - 1, parsed.day))
    .replace(".", "")
    .toUpperCase();
}

function groupKey(conversation: ChatConversation) {
  if (conversation.partyTitle || conversation.partyDate) {
    return `${conversation.partyTitle ?? "Festa"}|${conversation.partyDate ?? ""}`;
  }
  return "altre";
}

function groupLabel(conversation: ChatConversation) {
  const title = (conversation.partyTitle || "La tua festa").toUpperCase();
  const date = formatGroupDate(conversation.partyDate);
  return date ? `${title} · ${date}` : title;
}

function PeerPhoto({
  title,
  avatarUrl,
  rounded = "square",
}: {
  title: string;
  avatarUrl?: string;
  rounded?: "square" | "circle";
}) {
  const radius = rounded === "circle" ? "rounded-full" : "rounded-[16px]";
  if (avatarUrl) {
    return (
      <span className={cn("relative h-[52px] w-[52px] shrink-0 overflow-hidden", radius)}>
        <SafeImage src={avatarUrl} alt="" fill className="object-cover" sizes="52px" />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "flex h-[52px] w-[52px] shrink-0 items-center justify-center bg-platform-surface font-[family-name:var(--font-brand)] text-[17px] font-black text-platform-text",
        radius,
      )}
    >
      {initialsFromName(title) || "VU"}
    </span>
  );
}

export function PlatformMessagesScreen({
  isActive = true,
}: {
  isActive?: boolean;
}) {
  const {
    conversations,
    getMessages,
    openConversationId,
    openConversation,
    closeConversation,
    sendMessage,
  } = useChat();
  const { setTab } = useTabNavigation();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [supportOpen, setSupportOpen] = useState(false);

  useEffect(() => {
    if (!isActive && openConversationId) closeConversation();
    if (!isActive) setSupportOpen(false);
  }, [isActive, openConversationId, closeConversation]);

  const unreadTotal = conversations.reduce(
    (sum, item) => sum + item.unreadCount,
    0,
  );
  const visible = conversations.filter((item) =>
    filter === "unread" ? item.unreadCount > 0 : true,
  );

  const groups = useMemo(() => {
    const map = new Map<string, ChatConversation[]>();
    for (const conversation of visible) {
      const key = groupKey(conversation);
      const list = map.get(key) ?? [];
      list.push(conversation);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [visible]);

  const active = conversations.find((item) => item.id === openConversationId);
  if (active) {
    return (
      <PlatformChatThread
        conversation={active}
        messages={getMessages(active.id)}
        onBack={closeConversation}
        onSend={(body) => sendMessage(active.id, body)}
        onOpenParty={() => {
          closeConversation();
          setTab(active.viewerRole === "provider" ? "notifications" : "events");
        }}
      />
    );
  }

  if (supportOpen) {
    return (
      <div className="min-w-0 space-y-4">
        <button
          type="button"
          onClick={() => setSupportOpen(false)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-platform-border px-3 text-[14px] font-semibold text-platform-text"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Indietro
        </button>
        <PlatformPageHeader
          title="Assistenza VibeUp"
          subtitle="Scrivici per qualsiasi dubbio sulla tua festa"
        />
        <a
          href="mailto:info@vibeupevents.com"
          className="block rounded-[20px] border border-platform-border bg-platform-surface p-4 text-[15px] text-platform-text"
        >
          Scrivi a info@vibeupevents.com
        </a>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4 pb-4">
      <PlatformPageHeader title="Messaggi" />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "flex h-[34px] items-center rounded-full px-3.5 text-[13px] font-semibold",
            filter === "all"
              ? "bg-platform-text text-platform-bg"
              : "border border-platform-border text-platform-text-secondary",
          )}
        >
          Tutti
        </button>
        <button
          type="button"
          onClick={() => setFilter("unread")}
          className={cn(
            "flex h-[34px] items-center rounded-full px-3.5 text-[13px]",
            filter === "unread"
              ? "bg-platform-text font-semibold text-platform-bg"
              : "border border-platform-border text-[#C9CAD0]",
          )}
        >
          Da leggere · {unreadTotal}
        </button>
      </div>

      {conversations.length === 0 ? (
        <PlatformEmptyState
          icon={MessageCircle}
          title="Nessun messaggio ancora"
          body="Qui arriveranno i messaggi dei locali quando scrivi o ricevi una risposta sulla tua festa."
        />
      ) : (
        <div className="space-y-1">
          {groups.map(([key, items]) => (
            <section key={key}>
              <p className="px-0 py-1 text-[11px] font-bold tracking-[1px] text-platform-text-tertiary">
                {groupLabel(items[0]!)}
              </p>
              {items.map((conversation, index) => (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => openConversation(conversation.id)}
                  className={cn(
                    "flex w-full items-center gap-3 py-3 text-left",
                    index > 0 ? "border-t border-platform-surface" : "",
                  )}
                >
                  <PeerPhoto
                    title={conversation.title}
                    avatarUrl={conversation.avatarUrl}
                    rounded={conversation.avatarUrl ? "square" : "circle"}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          "truncate text-[15px] text-platform-text",
                          conversation.unreadCount > 0
                            ? "font-bold"
                            : "font-semibold",
                        )}
                      >
                        {conversation.title}
                        {conversation.peerSubtitle &&
                        conversation.viewerRole !== "provider" &&
                        conversation.serviceId
                          ? ` · ${conversation.peerSubtitle}`
                          : ""}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-[12px]",
                          conversation.unreadCount > 0
                            ? "font-semibold text-platform-teal"
                            : "text-platform-text-tertiary",
                        )}
                      >
                        {formatInboxTime(conversation.updatedAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-platform-text-secondary">
                      {[
                        formatPartyDay(conversation.partyDate),
                        conversation.partyStatus
                          ? partyStatusLabel(conversation.partyStatus)
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "truncate text-[13.5px]",
                          conversation.unreadCount > 0
                            ? "text-[#C9CAD0]"
                            : "text-platform-text-tertiary",
                        )}
                      >
                        {conversation.preview}
                      </span>
                      {conversation.unreadCount > 0 ? (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-platform-pink px-1.5 text-[11.5px] font-bold text-platform-bg">
                          {conversation.unreadCount}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              ))}
            </section>
          ))}

          <p className="pt-3 text-[11px] font-bold tracking-[1px] text-platform-text-tertiary">
            VIBEUP
          </p>
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="flex w-full items-center gap-3 py-3 text-left"
          >
            <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-platform-border bg-platform-surface font-[family-name:var(--font-brand)] text-[18px] font-extrabold">
              <span className="text-platform-teal">V</span>
              <span className="text-platform-pink">U</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start justify-between gap-2">
                <span className="text-[15px] font-semibold text-platform-text">
                  Assistenza VibeUp
                </span>
              </span>
              <span className="mt-0.5 block truncate text-[13.5px] text-platform-text-tertiary">
                Scrivici per qualsiasi dubbio sulla tua festa
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

function ChatRequestActions({
  conversation,
}: {
  conversation: ChatConversation;
}) {
  const { requests, resumeAvailabilityConfirm } = useAvailabilityRequests();
  if (conversation.viewerRole === "provider") return null;
  const request =
    requests.find((item) => item.id === conversation.requestId) ??
    requests.find(
      (item) =>
        item.locationId === conversation.locationId &&
        (item.status === "pending_user_confirm" ||
          item.status === "pending_user_review_proposal" ||
          item.status === "pending_deposit_payment"),
    );
  if (!request) return null;
  if (
    request.status !== "pending_user_confirm" &&
    request.status !== "pending_user_review_proposal" &&
    request.status !== "pending_deposit_payment"
  ) {
    return null;
  }
  const proposal = request.status === "pending_user_review_proposal";
  return (
    <div className="mx-4 mt-2">
      <button
        type="button"
        onClick={() => resumeAvailabilityConfirm(request.id)}
        className="h-11 w-full rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[14px] font-extrabold text-ink-inverse"
      >
        {proposal ? "Accetta la proposta" : "Conferma"}
      </button>
    </div>
  );
}

function PlatformChatThread({
  conversation,
  messages,
  onBack,
  onSend,
  onOpenParty,
}: {
  conversation: ChatConversation;
  messages: ChatMessage[];
  onBack: () => void;
  onSend: (body: string) => void;
  onOpenParty: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [keyboardInset, setKeyboardInset] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  function scrollToLatest() {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight });
    bottomRef.current?.scrollIntoView({ block: "end" });
  }

  useLayoutEffect(() => {
    scrollToLatest();
  }, [conversation.id, messages]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const sync = () => {
      const inset = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      setKeyboardInset(inset);
      window.requestAnimationFrame(scrollToLatest);
    };
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
    };
  }, []);

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    const body = draft.trim();
    if (!body) return;
    onSend(body);
    setDraft("");
    window.requestAnimationFrame(() => {
      scrollToLatest();
      inputRef.current?.focus({ preventScroll: true });
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSubmit();
    }
  }

  const lastMineIndex = [...messages]
    .map((item, index) => ({ item, index }))
    .reverse()
    .find((entry) => entry.item.sender === "me")?.index;
  const lastTheirsIndex = [...messages]
    .map((item, index) => ({ item, index }))
    .reverse()
    .find((entry) => entry.item.sender === "them")?.index;

  const partyLine = [
    conversation.partyTitle,
    formatPartyDay(conversation.partyDate),
  ]
    .filter(Boolean)
    .join(" · ");
  const partyMeta = [
    conversation.guestCount ? `${conversation.guestCount} ospiti` : "",
    conversation.startTime && conversation.endTime
      ? `${conversation.startTime} – ${conversation.endTime}`
      : conversation.startTime || "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className="fixed inset-x-0 top-0 z-40 mx-auto flex h-[100dvh] w-full flex-col bg-platform-bg text-platform-text lg:left-56 lg:right-8 lg:max-w-6xl"
      style={{ paddingBottom: keyboardInset }}
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-platform-surface px-4 py-3.5">
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-platform-border"
          aria-label="Indietro"
        >
          <ArrowLeft className="h-[18px] w-[18px]" aria-hidden />
        </button>
        {conversation.avatarUrl ? (
          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-[12px]">
            <SafeImage
              src={conversation.avatarUrl}
              alt=""
              fill
              className="object-cover"
              sizes="40px"
            />
          </span>
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-platform-surface font-[family-name:var(--font-brand)] text-[13px] font-black">
            {initialsFromName(conversation.title) || "VU"}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold">{conversation.title}</p>
          <p className="truncate text-[12px] text-platform-text-secondary">
            {conversation.peerSubtitle || "Di solito risponde in giornata"}
          </p>
        </div>
      </header>

      {partyLine ? (
        <button
          type="button"
          onClick={onOpenParty}
          className="mx-4 mt-3 flex items-center justify-between gap-2.5 rounded-[16px] border border-platform-border bg-platform-surface px-3 py-2.5 text-left"
        >
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold">
              {partyLine}
            </span>
            {partyMeta ? (
              <span className="block text-[12px] text-platform-text-secondary">
                {partyMeta}
              </span>
            ) : null}
          </span>
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold",
              conversation.partyStatus === "confirmed"
                ? "bg-platform-teal text-platform-bg"
                : conversation.partyStatus === "proposal"
                  ? "bg-platform-pink text-platform-bg"
                  : "border border-platform-teal text-platform-teal",
            )}
          >
            {partyStatusLabel(conversation.partyStatus)}
          </span>
        </button>
      ) : null}

      <ChatRequestActions conversation={conversation} />

      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4"
      >
        <div className="flex min-h-full flex-col justify-end gap-2.5 py-4">
          {messages.length > 0 ? (
            <p className="self-center text-[11.5px] text-platform-text-tertiary">
              Oggi
            </p>
          ) : null}
          {messages.map((message, index) => {
            const mine = message.sender === "me";
            const showMineMeta = mine && index === lastMineIndex;
            const showTheirsMeta = !mine && index === lastTheirsIndex;
            return (
              <div key={message.id} className="flex flex-col gap-1">
                <div
                  className={cn(
                    "max-w-[78%] px-3.5 py-2.5 text-[14.5px] leading-[1.4]",
                    mine
                      ? "self-end rounded-[18px_18px_6px_18px] bg-platform-pink text-platform-bg"
                      : "self-start rounded-[18px_18px_18px_6px] border border-platform-border bg-platform-surface text-platform-text",
                  )}
                >
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
                </div>
                {showMineMeta ? (
                  <p className="self-end text-[11px] text-platform-text-tertiary">
                    {formatChatTime(message.createdAt)}
                    {message.status === "read" ? " · Letto" : ""}
                  </p>
                ) : null}
                {showTheirsMeta ? (
                  <p className="self-start text-[11px] text-platform-text-tertiary">
                    {formatChatTime(message.createdAt)}
                  </p>
                ) : null}
              </div>
            );
          })}
          <div ref={bottomRef} aria-hidden className="h-px w-full shrink-0" />
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t border-platform-border bg-platform-surface-2 px-3 pt-2.5"
        style={{
          paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        <label className="flex h-[46px] min-w-0 flex-1 items-center rounded-full border border-platform-border bg-platform-surface px-4">
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            enterKeyHint="send"
            placeholder="Scrivi un messaggio…"
            aria-label="Messaggio"
            className="min-w-0 flex-1 bg-transparent text-[14.5px] text-platform-text outline-none placeholder:text-platform-text-tertiary"
          />
        </label>
        <button
          type="submit"
          disabled={!draft.trim()}
          className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-platform-pink text-platform-bg disabled:opacity-40"
          aria-label="Invia"
        >
          <ArrowRight className="h-[19px] w-[19px]" strokeWidth={2.4} aria-hidden />
        </button>
      </form>
    </div>
  );
}
