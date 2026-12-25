"use client";

import { PlatformStickyBar } from "@/components/platform/sticky-bar";
import { useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useInboxBadge } from "@/context/inbox-badge-context";
import { useLocale } from "@/context/locale-context";
import { useProfileCommunications } from "@/context/profile-communications-context";
import { isPlatformLive } from "@/lib/platform";
import { cn } from "@/lib/utils";
import {
  PLATFORM_BUSINESS_TABS,
  PLATFORM_CONSUMER_TABS,
  PRELAUNCH_PLATFORM_CONSUMER_TABS,
  type TabId,
  type TabItem,
} from "@/types/navigation";
import {
  CalendarDays,
  House,
  Inbox,
  MessageCircle,
  PartyPopper,
  Search,
  Store,
  User,
  type LucideIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";

const TAB_ICONS: Partial<Record<TabId, LucideIcon>> = {
  home: House,
  events: PartyPopper,
  messages: MessageCircle,
  profile: User,
  notifications: Inbox,
  calendar: CalendarDays,
};

function useLiveConsumerChrome() {
  const pathname = usePathname() || "/";
  const [appPreview, setAppPreview] = useState(false);
  useLayoutEffect(() => {
    if (isPlatformLive() || pathname !== "/") {
      setAppPreview(false);
      return;
    }
    setAppPreview(new URLSearchParams(window.location.search).get("app") === "1");
  }, [pathname]);
  return isPlatformLive() || appPreview;
}

const BUSINESS_PROFILE_ICON = Store;

interface PlatformBottomNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  variant?: "consumer" | "business";
}

function isTabActive(
  tabId: TabId,
  activeTab: TabId,
  variant: "consumer" | "business",
) {
  if (tabId === activeTab) return true;
  if (variant === "consumer" && tabId === "home") {
    return activeTab === "explore" || activeTab === "notifications";
  }
  if (variant === "business" && tabId === "notifications") {
    return activeTab === "feste";
  }
  if (variant === "business" && tabId === "profile") {
    return activeTab === "profile";
  }
  return false;
}

export function PlatformBottomNav({
  activeTab,
  onTabChange,
  variant = "consumer",
}: PlatformBottomNavProps) {
  const { t } = useLocale();
  const { businessProfile } = useAppState();
  const {
    hasUnreadMessages,
    unreadMessages,
    hasUnreadNotifications,
    hasUnreadProfileComms,
  } = useInboxBadge();
  const { pendingManagerRequests } = useAvailabilityRequests();
  const pendingCount = pendingManagerRequests.length;
  const managerBadgeCount = Math.max(pendingCount, unreadMessages);
  const { communications } = useProfileCommunications();
  const hasUnreadEventUpdates = communications.some(
    (item) => item.kind === "request_status" && item.unread,
  );
  const isVenue = !businessProfile || businessProfile.category === "locale";
  const liveConsumerChrome = useLiveConsumerChrome();
  const tabs: TabItem[] =
    variant === "business"
      ? PLATFORM_BUSINESS_TABS.map((tab) =>
          tab.id === "profile" && !isVenue
            ? { ...tab, label: "Il mio profilo" }
            : tab,
        )
      : liveConsumerChrome
        ? PLATFORM_CONSUMER_TABS
        : PRELAUNCH_PLATFORM_CONSUMER_TABS;

  return (
    <PlatformStickyBar className={variant === "business" ? "md:hidden" : undefined}>
      <nav aria-label={t("Navigazione principale")} data-app-nav="" className="lg:flex lg:h-full lg:w-full lg:flex-col">
        <ul
          className={cn(
            "flex items-stretch justify-around rounded-[22px] border border-platform-border bg-platform-surface-2 px-1 py-1 lg:h-auto lg:flex-col lg:justify-start lg:gap-1 lg:rounded-[22px] lg:p-2",
            variant === "business" && "gap-1.5 px-1.5",
          )}
        >
          {tabs.map((tab) => {
            const isActive = isTabActive(tab.id, activeTab, variant);
            const Icon =
              variant === "business" && tab.id === "profile"
                ? BUSINESS_PROFILE_ICON
                : tab.id === "home" && !liveConsumerChrome
                  ? Search
                  : (TAB_ICONS[tab.id] ?? User);
            const showCount =
              (tab.id === "messages" && unreadMessages > 0) ||
              (variant === "business" &&
                tab.id === "notifications" &&
                managerBadgeCount > 0);
            const countValue =
              tab.id === "messages" ? unreadMessages : managerBadgeCount;
            const showBadge =
              (tab.id === "notifications" &&
                variant !== "business" &&
                hasUnreadNotifications) ||
              (tab.id === "events" && hasUnreadEventUpdates) ||
              (tab.id === "profile" &&
                variant === "consumer" &&
                hasUnreadProfileComms);

            return (
              <li key={tab.id} className="flex-1 lg:flex-none">
                <button
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={
                    showCount
                      ? `${t(tab.label)}, ${countValue}`
                      : showBadge
                        ? t("{label}, nuove notifiche").replaceAll(
                            "{label}",
                            t(tab.label),
                          )
                        : t(tab.label)
                  }
                  className={cn(
                    "flex h-[52px] w-full min-w-0 items-center justify-center gap-2 rounded-[18px] px-0.5 transition-colors lg:h-12 lg:justify-start lg:gap-3 lg:px-3 lg:text-[14px]",
                    variant === "business"
                      ? "flex-row text-[14px]"
                      : "flex-col gap-0.5 text-[11px]",
                    isActive
                      ? "bg-platform-divider font-semibold text-platform-text"
                      : "font-medium text-platform-text-tertiary",
                  )}
                >
                  <span className="relative inline-flex">
                    <Icon
                      className="h-5 w-5"
                      strokeWidth={2}
                      aria-hidden
                    />
                    {showCount ? (
                      <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-platform-pink px-1 text-[10px] font-bold text-platform-bg">
                        {countValue}
                      </span>
                    ) : showBadge ? (
                      <span
                        className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-platform-pink"
                        aria-hidden
                      />
                    ) : null}
                  </span>
                  <span className="max-w-full truncate px-0.5 leading-none">
                    {t(tab.label)}
                  </span>
                  {variant === "business" && showCount ? (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-platform-pink px-1 text-[11.5px] font-bold text-platform-bg">
                      {countValue}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </PlatformStickyBar>
  );
}
