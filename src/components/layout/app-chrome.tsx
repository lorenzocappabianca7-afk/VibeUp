"use client";

import {
  DemoAvailabilityBar,
  useDemoAvailabilityTarget,
} from "@/components/demo/demo-availability-bar";
import { DemoConfyGuide } from "@/components/demo/demo-confy-guide";
import { BottomNav } from "@/components/layout/bottom-nav";
import { ConsumerNotificationBell } from "@/components/platform/consumer-notification-bell";
import { PlatformBottomNav } from "@/components/platform/bottom-nav";
import { Footer } from "@/components/layout/footer";
import { EmailActivationBanner } from "@/components/auth/email-activation-banner";
import { AppWakeRecovery } from "@/components/pwa/app-wake-recovery";
import { PwaInstallBanner } from "@/components/pwa/pwa-install-banner";
import { useDemoMode } from "@/context/demo-mode-context";
import { useDemoLockedTab } from "@/lib/demo/chrome-lock";
import { requestDemoNudge } from "@/lib/demo/nudge";
import { useChat } from "@/context/chat-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { prelaunchChromeHideCss } from "@/components/home/prelaunch-critical-css";
import { isPlatformLive } from "@/lib/platform";
import { useLocale } from "@/context/locale-context";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";

function shouldHideBottomNav(pathname: string) {
  return (
    pathname.startsWith("/business") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/demo/book") ||
    pathname.startsWith("/demo/rating") ||
    pathname.startsWith("/location") ||
    pathname.startsWith("/service") ||
    pathname.startsWith("/scegli-servizio") ||
    pathname.startsWith("/r/") ||
    pathname === "/entra"
  );
}

function shouldHideFooter(pathname: string) {
  return (
    pathname.startsWith("/admin/demo") ||
    pathname.startsWith("/admin/iscrizioni") ||
    pathname.startsWith("/location") ||
    pathname.startsWith("/event") ||
    pathname.startsWith("/service") ||
    pathname.startsWith("/activate") ||
    pathname.startsWith("/scegli-servizio") ||
    pathname.startsWith("/r/") ||
    pathname === "/entra"
  );
}

function AppChromeNav() {
  const { t } = useLocale();
  const { activeTab, setTab, isBusinessUser } = useTabNavigation();
  const { isDemoMode } = useDemoMode();
  const demoLockedTab = useDemoLockedTab();
  const pathname = usePathname() || "/";
  const vendorHold =
    isDemoMode &&
    (pathname.startsWith("/demo/dj") || pathname.startsWith("/demo/photographer"));
  const [profileHint, setProfileHint] = useState(false);

  useEffect(() => {
    if (!profileHint) return;
    const timer = window.setTimeout(() => setProfileHint(false), 2800);
    return () => window.clearTimeout(timer);
  }, [profileHint]);

  return (
    <>
      {profileHint ? (
        <p
          role="status"
          className="fixed inset-x-4 z-[60] mx-auto max-w-md rounded-2xl border border-white/10 bg-surface px-4 py-3 text-center text-sm font-semibold text-primary-black shadow-[0_10px_30px_-12px_rgba(0,0,0,0.7)]"
          style={{
            bottom: "calc(5.4rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {t("Il profilo si sblocca con l'app vera, dal 01.01.2027.")}
        </p>
      ) : null}
      {isDemoMode ? (
        <BottomNav
          activeTab={activeTab}
          onTabChange={setTab}
          variant={isBusinessUser ? "business" : "consumer"}
          tabsLocked={demoLockedTab !== null || vendorHold}
          guideTab={vendorHold ? null : demoLockedTab}
          holdAllTabs={vendorHold}
          onLockedTab={
            isDemoMode
              ? (tab) => {
                  if (tab === "profile") {
                    setProfileHint(true);
                    return;
                  }
                  if (demoLockedTab === "home") requestDemoNudge();
                }
              : undefined
          }
        />
      ) : (
        <PlatformBottomNav
          activeTab={activeTab}
          onTabChange={setTab}
          variant={isBusinessUser ? "business" : "consumer"}
        />
      )}
    </>
  );
}

export function AppChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const hideNav = shouldHideBottomNav(pathname);
  const hideFooter = shouldHideFooter(pathname);
  const chromeLocked = useDemoLockedTab() !== null;
  const { isDemoMode, demoEntryReady, bookingConfirmed } = useDemoMode();
  const { openConversationId } = useChat();
  const { isBusinessUser } = useTabNavigation();
  const demoRequestLocation = useDemoAvailabilityTarget();
  const vendorStep =
    pathname.startsWith("/demo/dj") || pathname.startsWith("/demo/photographer");
  const showDemoRequestBar =
    !hideNav && demoRequestLocation != null && !vendorStep;
  const demoRoute = pathname === "/demo" || pathname.startsWith("/demo/");
  const [appPreview, setAppPreview] = useState(false);
  useLayoutEffect(() => {
    if (isPlatformLive() || pathname !== "/") {
      setAppPreview(false);
      return;
    }
    setAppPreview(new URLSearchParams(window.location.search).get("app") === "1");
  }, [pathname]);
  const prelaunchLanding = !isPlatformLive() && pathname === "/" && !appPreview;
  const hideInstall = isDemoMode || demoRoute || prelaunchLanding || isPlatformLive();
  const platformAppVisible =
    !prelaunchLanding &&
    !isDemoMode &&
    !demoRoute &&
    (isPlatformLive() || appPreview || pathname !== "/");
  const hideAppFooter =
    hideFooter ||
    demoRoute ||
    isDemoMode ||
    platformAppVisible ||
    (isPlatformLive() && (pathname === "/" || pathname.startsWith("/service/")));
  const hideChatNav =
    !isDemoMode && isBusinessUser && Boolean(openConversationId);
  const showTabs =
    !hideNav &&
    !hideChatNav &&
    !prelaunchLanding &&
    (!demoRoute || demoEntryReady);
  const showConsumerBell =
    !isBusinessUser &&
    !isDemoMode &&
    !prelaunchLanding &&
    (isPlatformLive() || appPreview || pathname !== "/") &&
    (pathname === "/" ||
      pathname.startsWith("/location") ||
      pathname.startsWith("/event") ||
      pathname.startsWith("/service"));

  return (
    <>
      <style>{prelaunchChromeHideCss}</style>
      <AppWakeRecovery />
      <div
        className="flex min-w-0 max-w-full flex-1 flex-col overflow-x-clip"
        style={{
          paddingTop: "env(safe-area-inset-top, 0px)",
        }}
      >
        <div
          className={chromeLocked ? "pointer-events-none" : undefined}
          inert={chromeLocked || undefined}
        >
          {!hideNav && !hideInstall && <PwaInstallBanner />}
          {!hideNav && !demoRoute && <EmailActivationBanner />}
        </div>
        <div
          className="min-w-0 max-w-full flex-1 overflow-x-clip"
          style={
            showTabs && hideAppFooter
              ? {
                  paddingBottom: bookingConfirmed
                    ? "calc(9.75rem + env(safe-area-inset-bottom, 0px))"
                    : showDemoRequestBar
                      ? "max(var(--vu-demo-pad, 0px), calc(15.5rem + env(safe-area-inset-bottom, 0px)))"
                      : vendorStep
                        ? "max(var(--vu-demo-pad, 0px), calc(12.4rem + env(safe-area-inset-bottom, 0px)))"
                        : isBusinessUser && !isDemoMode
                          ? "calc(7rem + env(safe-area-inset-bottom, 0px))"
                          : "var(--vu-demo-pad, calc(7rem + env(safe-area-inset-bottom, 0px)))",
                  backgroundColor: "#0F1115",
                }
              : undefined
          }
        >
          {children}
        </div>
        {hideAppFooter ? null : (
          <div
            className={chromeLocked ? "pointer-events-none" : undefined}
            inert={chromeLocked || undefined}
          >
            <Footer withNavOffset={!hideNav} />
          </div>
        )}
      </div>
      {showDemoRequestBar && demoRequestLocation ? (
        <DemoAvailabilityBar location={demoRequestLocation} />
      ) : null}
      {isDemoMode && !hideNav ? <DemoConfyGuide /> : null}
      {showConsumerBell ? <ConsumerNotificationBell /> : null}
      {showTabs ? <AppChromeNav /> : null}
    </>
  );
}
