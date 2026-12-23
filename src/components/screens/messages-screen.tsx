"use client";

import { PlatformCard } from "@/components/platform/card";
import { PlatformEmptyState } from "@/components/platform/empty-state";
import { PlatformPageHeader } from "@/components/platform/page-header";
import {
  formatChatTime,
  formatPreviewTime,
  useChat,
  type ChatDeliveryStatus,
  type ChatMessage,
  type ChatPeerKind,
} from "@/context/chat-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { useLocale } from "@/context/locale-context";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  MessageCircle,
  SendHorizontal,
  Sparkles,
  User,
} from "lucide-react";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

function MessageReceipt({ status }: { status: ChatDeliveryStatus }) {
  const read = status === "read";
  const count = status === "sent" ? 1 : 2;
  const label =
    status === "sent"
      ? "Inviato"
      : status === "delivered"
        ? "Consegnato"
        : "Letto";

  return (
    <span
      className="inline-flex items-center gap-[3px]"
      aria-label={label}
      title={label}
    >
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={cn(
            "h-[7px] w-[7px] rounded-full border transition-colors duration-300",
            read
              ? "border-brand-teal bg-brand-teal"
              : "border-[#B8B8BE] bg-surface",
          )}
        />
      ))}
    </span>
  );
}

function PeerAvatar({
  title,
  kind,
  avatarUrl,
  size = "md",
}: {
  title: string;
  kind: ChatPeerKind;
  avatarUrl?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const initials = title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={`Avatar di ${title}`}
        className={cn(
          "shrink-0 rounded-full object-cover ring-1 ring-white/10",
          sizeClass,
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-surface-2 text-primary-black/70 ring-1 ring-white/10",
        sizeClass,
      )}
      aria-hidden
    >
      {kind === "ai" ? (
        <Sparkles className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      ) : initials ? (
        <span className="text-[11px] font-bold">{initials}</span>
      ) : (
        <User className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      )}
    </span>
  );
}

export const MessagesScreen = memo(function MessagesScreen({
  isActive = true,
}: {
  /** False when another tab is showing — close open threads so unread/badges stay correct. */
  isActive?: boolean;
}) {
  const { isDemoMode } = useDemoMode();
  const { t } = useLocale();
  const {
    conversations,
    getMessages,
    openConversationId,
    openConversation,
    closeConversation,
    sendMessage,
  } = useChat();

  useEffect(() => {
    if (!isActive && openConversationId) {
      closeConversation();
    }
  }, [isActive, openConversationId, closeConversation]);

  const active = conversations.find((item) => item.id === openConversationId);

  if (active) {
    return (
      <ConversationThread
        conversationId={active.id}
        title={active.title}
        kind={active.kind}
        avatarUrl={active.avatarUrl}
        messages={getMessages(active.id)}
        onBack={closeConversation}
        onSend={(body) => sendMessage(active.id, body)}
      />
    );
  }

  if (!isDemoMode) {
    return (
      <div className="min-w-0 space-y-5">
        <PlatformPageHeader
          title={t("Messaggi")}
          subtitle={t("Chat con locali e servizi della tua festa")}
        />
        {conversations.length === 0 ? (
          <PlatformEmptyState
            icon={MessageCircle}
            title={t("Nessun messaggio ancora")}
            body={t("Quando scrivi a un locale o a un servizio, la chat compare qui.")}
          />
        ) : (
          <ul className="space-y-2">
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                <button
                  type="button"
                  onClick={() => openConversation(conversation.id)}
                  className="w-full text-left"
                >
                  <PlatformCard className="flex gap-3">
                    <PeerAvatar
                      title={conversation.title}
                      kind={conversation.kind}
                      avatarUrl={conversation.avatarUrl}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate text-[15px] font-semibold text-platform-text">
                          {conversation.title}
                        </p>
                        <span className="shrink-0 text-[11px] text-platform-text-tertiary">
                          {formatPreviewTime(conversation.updatedAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[13px] text-platform-text-secondary">
                        {conversation.preview}
                      </p>
                    </div>
                    {conversation.unreadCount > 0 ? (
                      <span className="mt-1 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-platform-pink px-1.5 text-[10px] font-bold text-platform-bg">
                        {conversation.unreadCount}
                      </span>
                    ) : null}
                  </PlatformCard>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <header>
        <h1 className="text-[1.75rem] font-extrabold tracking-tight text-primary-black">
          Chat
        </h1>
        <p className="mt-1 text-sm text-primary-black/60">
          Apri una chat, scrivi e ricevi risposte in tempo reale
        </p>
      </header>

      {conversations.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-16 text-primary-black/40">
          <MessageCircle className="h-8 w-8" aria-hidden />
          <p className="text-sm">Nessuna conversazione ancora</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {conversations.map((conversation) => (
            <li key={conversation.id}>
              <button
                type="button"
                onClick={() => openConversation(conversation.id)}
                className={cn(
                  "flex w-full gap-3 rounded-2xl border p-4 text-left transition-colors duration-300",
                  conversation.unreadCount > 0
                    ? "border-brand-teal/20 bg-brand-teal/[0.08] hover:bg-brand-teal/[0.12]"
                    : "border-primary-black/8 bg-background hover:bg-primary-black/[0.02]",
                )}
              >
                <PeerAvatar
                  title={conversation.title}
                  kind={conversation.kind}
                  avatarUrl={conversation.avatarUrl}
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-semibold text-primary-black">
                      {conversation.title}
                    </p>
                    <span className="shrink-0 text-[11px] text-primary-black/40">
                      {formatPreviewTime(conversation.updatedAt)}
                    </span>
                  </div>
                  <p
                    className={cn(
                      "mt-0.5 line-clamp-2 text-sm",
                      conversation.unreadCount > 0
                        ? "font-medium text-primary-black/75"
                        : "text-primary-black/55",
                    )}
                  >
                    {conversation.preview}
                  </p>
                </div>
                {conversation.unreadCount > 0 && (
                  <span className="mt-1 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-pink px-1.5 text-[10px] font-bold text-ink-inverse">
                    {conversation.unreadCount}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

function ConversationThread({
  conversationId,
  title,
  kind,
  avatarUrl,
  messages,
  onBack,
  onSend,
}: {
  conversationId: string;
  title: string;
  kind: ChatPeerKind;
  avatarUrl?: string;
  messages: ChatMessage[];
  onBack: () => void;
  onSend: (body: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  function scrollToLatest(behavior: ScrollBehavior = "auto") {
    const list = listRef.current;
    if (list) {
      list.scrollTo({ top: list.scrollHeight, behavior });
    }
    bottomRef.current?.scrollIntoView({ block: "end", behavior });
  }

  // Entering a chat: jump straight to the latest message + composer (WhatsApp-style).
  useLayoutEffect(() => {
    scrollToLatest("auto");
  }, [conversationId]);

  useLayoutEffect(() => {
    scrollToLatest("auto");
  }, [messages]);

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    const body = draft.trim();
    if (!body) return;
    onSend(body);
    setDraft("");
    window.requestAnimationFrame(() => {
      scrollToLatest("auto");
      inputRef.current?.focus({ preventScroll: true });
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  }

  return (
    <div className="flex h-[calc(100dvh-9.75rem)] flex-col overflow-hidden sm:h-[min(70dvh,640px)]">
      <header className="flex shrink-0 items-center gap-2 border-b border-primary-black/8 pb-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-full text-primary-black/70 transition-colors hover:bg-primary-black/[0.05]"
          aria-label="Torna alle chat"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <PeerAvatar
              title={title}
              kind={kind}
              avatarUrl={avatarUrl}
              size="md"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-primary-black">
                {title}
              </h1>
              <p className="text-[11px] text-primary-black/45">
                {kind === "ai" ? "Assistente VibeUp" : "Chat diretta"}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-0.5"
      >
        <div className="flex min-h-full flex-col justify-end gap-2.5 py-4">
          {messages.map((message) => {
            const mine = message.sender === "me";
            return (
              <div
                key={message.id}
                className={cn(
                  "flex items-end gap-2",
                  mine ? "justify-end" : "justify-start",
                )}
              >
                {!mine && (
                  <PeerAvatar
                    title={title}
                    kind={kind}
                    avatarUrl={avatarUrl}
                    size="sm"
                  />
                )}
                <div
                  className={cn(
                    "max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                    mine
                      ? "rounded-br-md bg-brand-teal/25 text-primary-black ring-1 ring-brand-teal/30"
                      : "rounded-bl-md bg-surface-2 text-primary-black/90",
                  )}
                >
                  <p className="whitespace-pre-wrap break-words">
                    {message.body}
                  </p>
                  <div
                    className={cn(
                      "mt-1 flex items-center gap-1.5",
                      mine ? "justify-end" : "justify-start",
                    )}
                  >
                    <span
                      className={cn(
                        "text-[10px]",
                        mine ? "text-primary-black/50" : "text-primary-black/40",
                      )}
                    >
                      {formatChatTime(message.createdAt)}
                    </span>
                    {mine && (
                      <MessageReceipt status={message.status ?? "sent"} />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} aria-hidden className="h-px w-full shrink-0" />
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t border-primary-black/8 bg-background pt-3 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-primary-black/10 bg-surface p-2 shadow-[0_2px_12px_rgba(0,0,0,0.25)]">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            enterKeyHint="send"
            placeholder="Scrivi un messaggio…"
            className="max-h-28 min-h-[40px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base text-primary-black outline-none placeholder:text-primary-black/40"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-teal text-ink-inverse transition-opacity disabled:opacity-40"
            aria-label="Invia"
          >
            <SendHorizontal className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </form>
    </div>
  );
}
