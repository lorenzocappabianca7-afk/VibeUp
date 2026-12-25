"use client";

import { useAppState } from "@/context/app-state-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { useDemoLockedTab } from "@/lib/demo/chrome-lock";
import { isBodyScrollLocked } from "@/lib/body-scroll-lock";
import { buildShellTabHref, usesDemoShell, withAdminApp } from "@/lib/demo/shell";
import { pushHomeHref, replaceHomeHref } from "@/lib/home-navigation";
import { recoverInteractiveSession } from "@/lib/session-health";
import {
  ALL_TAB_IDS,
  BUSINESS_TABS,
  CONSUMER_TABS,
  PLATFORM_BUSINESS_TABS,
  PLATFORM_CONSUMER_TABS,
  isPlatformBusinessTabId,
  type TabId,
} from "@/types/navigation";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  startTransition,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface TabNavigationContextValue {
  activeTab: TabId;
  setTab: (tab: TabId) => void;
  isBusinessUser: boolean;
}

const TabNavigationContext = createContext<TabNavigationContextValue | null>(
  null,
);

const TAB_NAVIGATION_FALLBACK: TabNavigationContextValue = {
  activeTab: "home",
  setTab: () => undefined,
  isBusinessUser: false,
};

/** Safe provider for Suspense fallbacks / first paint before searchParams resolve */
export function TabNavigationFallbackProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <TabNavigationContext.Provider value={TAB_NAVIGATION_FALLBACK}>
      {children}
    </TabNavigationContext.Provider>
  );
}

function resolveTabFromLocation(
  pathname: string,
  tabParam: string | null,
  isBusinessUser: boolean,
  isDemoMode: boolean,
): TabId {
  if (pathname.startsWith("/event")) {
    return isBusinessUser ? "calendar" : "events";
  }
  if (pathname.startsWith("/location") || pathname.startsWith("/service")) {
    if (isBusinessUser) return "profile";
    return isDemoMode ? "explore" : "home";
  }

  if (pathname === "/" || pathname === "" || pathname === "/demo") {
    if (tabParam && ALL_TAB_IDS.has(tabParam as TabId)) {
      const tab = tabParam as TabId;
      if (isBusinessUser) {
        if (isDemoMode) {
          if (
            tab === "notifications" ||
            tab === "calendar" ||
            tab === "feste" ||
            tab === "profile"
          ) {
            return tab;
          }
          return "notifications";
        }
        if (isPlatformBusinessTabId(tab)) return tab;
        return "notifications";
      }
      if (isDemoMode) {
        if (
          tab === "explore" ||
          tab === "home" ||
          tab === "events" ||
          tab === "messages" ||
          tab === "profile"
        ) {
          return tab;
        }
        return "home";
      }
      if (
        tab === "explore" ||
        tab === "home" ||
        tab === "events" ||
        tab === "messages" ||
        tab === "profile" ||
        tab === "notifications"
      ) {
        return tab;
      }
      return "home";
    }
    return isBusinessUser ? "notifications" : "home";
  }

  return isBusinessUser ? "notifications" : "home";
}

function buildTabHref(
  tab: TabId,
  isBusinessUser: boolean,
  demoShell: boolean,
) {
  return buildShellTabHref(tab, isBusinessUser, demoShell);
}

function getAllowedTabs(
  isBusinessUser: boolean,
  isDemoMode: boolean,
): Set<TabId> {
  if (isDemoMode) {
    return new Set(
      (isBusinessUser ? BUSINESS_TABS : CONSUMER_TABS).map((tab) => tab.id),
    );
  }
  if (isBusinessUser) {
    return new Set<TabId>([
      ...PLATFORM_BUSINESS_TABS.map((tab) => tab.id),
      "feste",
      "messages",
      "profile",
    ]);
  }
  return new Set<TabId>([
    ...PLATFORM_CONSUMER_TABS.map((tab) => tab.id),
    "explore",
    "notifications",
  ]);
}

function tabParamFromHref(href: string): string | null {
  const query = href.includes("?") ? href.slice(href.indexOf("?") + 1) : "";
  if (!query) return null;
  return new URLSearchParams(query).get("tab");
}

/**
 * Sync URL search `tab` into state without a Next.js RSC navigation.
 * `window.history.replaceState` is patched and can remount `/` (boot splash).
 */

/** Isolated so useSearchParams suspension never blanks the whole app shell. */
function TabParamSync({ onTab }: { onTab: (tab: string | null) => void }) {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");

  useEffect(() => {
    // Prefer the live address bar. After home tab switches we use
    // history.replaceState — Next's useSearchParams can stay stale and would
    // otherwise overwrite the tab back to explore/null.
    const fromLocation = new URLSearchParams(window.location.search).get("tab");
    onTab(fromLocation);
  }, [onTab, tab]);

  // Back/forward after history.replaceState (home tab switches).
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      onTab(params.get("tab"));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [onTab]);

  return null;
}

export function TabNavigationProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { isBusinessUser } = useAppState();
  const { isDemoMode } = useDemoMode();
  const demoLockedTab = useDemoLockedTab();
  const [tabParam, setTabParam] = useState<string | null>(null);
  const [pinnedTab, setPinnedTab] = useState<TabId | null>(null);
  const locationEntryRef = useRef(false);

  const urlTab = useMemo(
    () =>
      resolveTabFromLocation(pathname, tabParam, isBusinessUser, isDemoMode),
    [pathname, tabParam, isBusinessUser, isDemoMode],
  );

  const [optimisticTab, setOptimisticTab] = useState<TabId | null>(null);
  const [prevUrlTab, setPrevUrlTab] = useState(urlTab);
  const scrollByTabRef = useRef<Partial<Record<TabId, number>>>({});
  const previousTabRef = useRef<TabId>(urlTab);
  const skipNextScrollRestoreRef = useRef(false);

  // When the URL changes (back/forward), drop optimistic override during render.
  if (urlTab !== prevUrlTab) {
    setPrevUrlTab(urlTab);
    setOptimisticTab(null);
  }

  const allowed = getAllowedTabs(isBusinessUser, isDemoMode);
  // Chat is allowed for consumer deep-links even if not in the demo bottom bar.
  if (!isBusinessUser) {
    allowed.add("messages");
  }
  const fallback: TabId = isBusinessUser ? "notifications" : "home";
  const candidate = optimisticTab ?? urlTab;
  const resolvedTab = allowed.has(candidate) ? candidate : fallback;
  const onHome = pathname === "/" || pathname === "" || pathname === "/demo";
  const demoShell = usesDemoShell(pathname, isDemoMode);
  const activeTab =
    pinnedTab ??
    (demoLockedTab && pathname === "/demo" && !isBusinessUser
      ? demoLockedTab
      : resolvedTab);

  // A typed /location/… link redirects here. The guide lock must not
  // send that visit back to the current step.
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("from") !== "location") return;
    locationEntryRef.current = true;
    params.delete("from");
    const query = params.toString();
    replaceHomeHref(`${window.location.pathname}${query ? `?${query}` : ""}`);
    const returnTab = isDemoMode ? "explore" : "home";
    setPinnedTab(returnTab);
    setTabParam(returnTab);
  }, [isDemoMode]);

  useEffect(() => {
    router.prefetch("/");
    router.prefetch("/?tab=explore");
    router.prefetch("/?tab=events");
    router.prefetch("/?tab=profile");
    router.prefetch("/?tab=messages");
    router.prefetch("/?tab=notifications");
    if (isDemoMode) {
      router.prefetch("/demo");
      router.prefetch("/demo?tab=explore");
      router.prefetch("/demo?tab=events");
      router.prefetch("/demo?tab=profile");
    }
  }, [isDemoMode, router]);

  // Keep the address bar aligned if mode switch invalidates the current tab.
  useEffect(() => {
    if (!onHome) return;
    if (locationEntryRef.current) return;
    if (candidate === activeTab) return;

    const href = buildTabHref(activeTab, isBusinessUser, demoShell);
    const nextParam = tabParamFromHref(href);
    replaceHomeHref(href);
    startTransition(() => {
      setTabParam(nextParam);
    });
  }, [activeTab, candidate, demoShell, isBusinessUser, onHome]);

  // Restore scroll per tab after the panel is visible.
  useEffect(() => {
    if (previousTabRef.current === activeTab) return;

    // Under body scroll lock, scrollY is often 0 / wrong — keep last good value.
    if (!isBodyScrollLocked()) {
      scrollByTabRef.current[previousTabRef.current] = window.scrollY;
    }
    previousTabRef.current = activeTab;

    // Drop orphan overlay locks when leaving a tab (search/filters/modals).
    recoverInteractiveSession();

    if (skipNextScrollRestoreRef.current) {
      skipNextScrollRestoreRef.current = false;
      return;
    }

    const nextY = isDemoMode ? 0 : (scrollByTabRef.current[activeTab] ?? 0);
    window.scrollTo({ top: nextY, left: 0, behavior: "auto" });
  }, [activeTab, isDemoMode]);

  const setTab = useCallback(
    (tab: TabId) => {
      if (demoLockedTab && tab !== demoLockedTab) {
        const demoForward =
          (demoLockedTab === "home" && tab === "explore") ||
          (demoLockedTab === "explore" && tab === "events");
        if (!demoForward) return;
      }
      if (
        !isDemoMode &&
        !isBusinessUser &&
        (tab === "home" || tab === "explore")
      ) {
        window.dispatchEvent(new Event("vibeup-scopri-reset"));
      }
      if (tab === activeTab && onHome) {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
        if (
          !isDemoMode &&
          !isBusinessUser &&
          (tab === "home" || tab === "explore")
        ) {
          replaceHomeHref(withAdminApp("/"));
          setTabParam(null);
        }
        return;
      }
      locationEntryRef.current = false;
      setPinnedTab(null);

      const href = buildTabHref(tab, isBusinessUser, demoShell);

      // Optimistic UI: swap panel immediately.
      setOptimisticTab(tab);

      if (onHome) {
        // Same document — native history only. Next's patched replaceState
        // remounts `/` and replays the boot splash.
        setTabParam(tabParamFromHref(href));
        replaceHomeHref(href);
        return;
      }

      skipNextScrollRestoreRef.current = true;
      setTabParam(tabParamFromHref(href));
      pushHomeHref(router, href);
    },
    [activeTab, demoLockedTab, demoShell, isBusinessUser, isDemoMode, onHome, router],
  );

  const value = useMemo(
    () => ({
      activeTab,
      setTab,
      isBusinessUser,
    }),
    [activeTab, setTab, isBusinessUser],
  );

  return (
    <TabNavigationContext.Provider value={value}>
      <Suspense fallback={null}>
        <TabParamSync onTab={setTabParam} />
      </Suspense>
      {children}
    </TabNavigationContext.Provider>
  );
}

export function useTabNavigation() {
  const context = useContext(TabNavigationContext);
  if (!context) {
    throw new Error(
      "useTabNavigation must be used within TabNavigationProvider",
    );
  }
  return context;
}
