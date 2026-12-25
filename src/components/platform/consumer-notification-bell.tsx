"use client";

import { PlatformCard } from "@/components/platform/card";
import { PlatformEmptyState } from "@/components/platform/empty-state";
import { useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useChat } from "@/context/chat-context";
import { useLocale } from "@/context/locale-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import {
  buildConsumerNotifications,
  readSeenNotificationIds,
  writeSeenNotificationIds,
  type ConsumerNotification,
} from "@/lib/platform/consumer-notifications";
import { Bell } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export function ConsumerNotificationBell() {
  const { locale, t } = useLocale();
  const { currentUser } = useAppState();
  const { requests } = useAvailabilityRequests();
  const { conversations } = useChat();
  const { setTab } = useTabNavigation();
  const [open, setOpen] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [bannerOffset, setBannerOffset] = useState(0);

  useEffect(() => {
    setSeenIds(readSeenNotificationIds(currentUser.id));
  }, [currentUser.id]);

  useEffect(() => {
    function syncBannerOffset() {
      const banner = document.querySelector("[data-pwa-install]");
      setBannerOffset(
        banner instanceof HTMLElement ? banner.getBoundingClientRect().height : 0,
      );
    }
    syncBannerOffset();
    const observer = new MutationObserver(syncBannerOffset);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", syncBannerOffset);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncBannerOffset);
    };
  }, []);

  const notifications = useMemo(
    () =>
      buildConsumerNotifications({
        requests,
        userId: currentUser.id,
        locale,
        conversations,
      }),
    [conversations, currentUser.id, locale, requests],
  );

  const unread = notifications.filter((item) => !seenIds.includes(item.id));
  const unreadCount = unread.length;

  function markSeen(id: string) {
    setSeenIds((current) => {
      if (current.includes(id)) return current;
      const next = [...current, id];
      writeSeenNotificationIds(currentUser.id, next);
      return next;
    });
  }

  function openNotification(item: ConsumerNotification) {
    markSeen(item.id);
    setOpen(false);
    if (item.requestId) {
      try {
        sessionStorage.setItem("vibeup-open-party", item.requestId);
        if (item.kind === "message") {
          sessionStorage.setItem("vibeup-open-party-chat", "1");
        }
      } catch {
        // ignore
      }
    }
    setTab("events");
    window.dispatchEvent(new Event("vibeup-open-party"));
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 z-[55] flex h-11 w-11 items-center justify-center rounded-full border border-platform-border bg-platform-surface-2 text-platform-text lg:right-8"
        style={{
          top: `calc(max(0.75rem, env(safe-area-inset-top, 0px)) + ${bannerOffset}px)`,
        }}
        aria-label={
          unreadCount > 0
            ? t("Notifiche, {n} non lette").replace("{n}", String(unreadCount))
            : t("Notifiche")
        }
      >
        <Bell className="h-5 w-5" strokeWidth={1.8} aria-hidden />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-platform-pink px-1 text-[11px] font-bold text-platform-bg">
            {unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-4 sm:items-center">
          <button
            type="button"
            className="absolute inset-0"
            aria-label={t("Chiudi")}
            onClick={() => setOpen(false)}
          />
          <div className="relative z-[1] max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-[24px] bg-platform-surface p-4 text-platform-text">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-[family-name:var(--font-brand)] text-[20px] font-extrabold">
                {t("Notifiche")}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[14px] font-semibold text-platform-teal"
              >
                {t("Chiudi")}
              </button>
            </div>
            {notifications.length === 0 ? (
              <PlatformEmptyState
                icon={Bell}
                title={t("Nessuna notifica ancora")}
                body={t("Quando una richiesta cambia stato, la trovi qui.")}
              />
            ) : (
              <ul className="space-y-2">
                {notifications.map((item) => {
                  const unreadItem = !seenIds.includes(item.id);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => openNotification(item)}
                        className="w-full text-left"
                      >
                        <PlatformCard>
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`min-w-0 truncate text-[15px] ${
                                unreadItem ? "font-extrabold" : "font-semibold"
                              } text-platform-text`}
                            >
                              {item.title}
                            </p>
                            <span className="shrink-0 text-[11px] text-platform-text-tertiary">
                              {item.timeLabel}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[13px] text-platform-text-secondary">
                            {item.body}
                          </p>
                        </PlatformCard>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
