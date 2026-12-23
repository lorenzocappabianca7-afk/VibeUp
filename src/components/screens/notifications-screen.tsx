"use client";

import { PlatformCard } from "@/components/platform/card";
import { PlatformEmptyState } from "@/components/platform/empty-state";
import { PlatformPageHeader } from "@/components/platform/page-header";
import { useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useLocale } from "@/context/locale-context";
import { useProfileCommunications } from "@/context/profile-communications-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { buildConsumerNotifications } from "@/lib/platform/consumer-notifications";
import { Bell, ChevronLeft } from "lucide-react";
import { useMemo } from "react";

export function NotificationsScreen() {
  const { locale, t } = useLocale();
  const { currentUser } = useAppState();
  const { requests } = useAvailabilityRequests();
  const { communications } = useProfileCommunications();
  const { setTab } = useTabNavigation();

  const notifications = useMemo(
    () =>
      buildConsumerNotifications({
        requests,
        communications,
        userId: currentUser.id,
        locale,
      }),
    [communications, currentUser.id, locale, requests],
  );

  return (
    <div className="min-w-0 space-y-5">
      <button
        type="button"
        onClick={() => setTab("home")}
        className="inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-platform-teal"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden />
        {t("Scopri")}
      </button>
      <PlatformPageHeader
        title={t("Notifiche")}
        subtitle={t("Aggiornamenti sulle tue richieste e sulla festa")}
      />
      {notifications.length === 0 ? (
        <PlatformEmptyState
          icon={Bell}
          title={t("Nessuna notifica ancora")}
          body={t("Quando una richiesta cambia stato, la trovi qui.")}
        />
      ) : (
        <ul className="space-y-2">
          {notifications.map((item) => (
            <li key={item.id}>
              <PlatformCard>
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 truncate text-[15px] font-semibold text-platform-text">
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
