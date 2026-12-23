"use client";

import { HomeScreen } from "@/components/screens/home-screen";
import { useChat } from "@/context/chat-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { APP_SHELL_WIDTH_CLASS, cn, PLATFORM_SHELL_WIDTH_CLASS } from "@/lib/utils";
import type { TabId } from "@/types/navigation";
import dynamic from "next/dynamic";
import { useState } from "react";

const ExploreScreen = dynamic(
  () => import("@/components/screens/explore-screen").then((mod) => mod.ExploreScreen),
  { loading: () => <div className="bg-[#0F1115]" aria-hidden /> },
);
const MyEventsScreen = dynamic(
  () => import("@/components/screens/my-events-screen").then((mod) => mod.MyEventsScreen),
  {
    loading: () => <div className="bg-[#0F1115]" aria-hidden />,
  },
);
const MessagesScreen = dynamic(
  () => import("@/components/screens/messages-screen").then((mod) => mod.MessagesScreen),
  { loading: () => null },
);
const ProfileScreen = dynamic(
  () => import("@/components/screens/profile-screen").then((mod) => mod.ProfileScreen),
  { loading: () => null },
);
const PlatformProfileScreen = dynamic(
  () =>
    import("@/components/screens/platform-profile-screen").then(
      (mod) => mod.PlatformProfileScreen,
    ),
  { loading: () => null },
);
const BusinessCalendarScreen = dynamic(
  () =>
    import("@/components/screens/business-calendar-screen").then(
      (mod) => mod.BusinessCalendarScreen,
    ),
  { loading: () => null },
);
const BusinessFesteScreen = dynamic(
  () => import("@/components/screens/business-feste-screen").then((mod) => mod.BusinessFesteScreen),
  { loading: () => null },
);
const BusinessNotificationsScreen = dynamic(
  () =>
    import("@/components/screens/business-notifications-screen").then(
      (mod) => mod.BusinessNotificationsScreen,
    ),
  { loading: () => null },
);
const PlatformManagerRequestsScreen = dynamic(
  () =>
    import("@/components/screens/platform-manager-requests-screen").then(
      (mod) => mod.PlatformManagerRequestsScreen,
    ),
  { loading: () => null },
);
const PlatformManagerCalendarScreen = dynamic(
  () =>
    import("@/components/screens/platform-manager-calendar-screen").then(
      (mod) => mod.PlatformManagerCalendarScreen,
    ),
  { loading: () => null },
);
const PlatformManagerProfileScreen = dynamic(
  () =>
    import("@/components/screens/platform-manager-profile-screen").then(
      (mod) => mod.PlatformManagerProfileScreen,
    ),
  { loading: () => null },
);
const NotificationsScreen = dynamic(
  () =>
    import("@/components/screens/notifications-screen").then(
      (mod) => mod.NotificationsScreen,
    ),
  { loading: () => null },
);

function TabPanel({
  tab,
  activeTab,
  visited,
  active,
  children,
}: {
  tab: TabId;
  activeTab: TabId;
  visited: boolean;
  active?: boolean;
  children: React.ReactNode;
}) {
  if (!visited) return null;

  const isActive = active ?? activeTab === tab;

  return (
    <div
      className={cn(
        "min-w-0 w-full max-w-full overflow-x-clip",
        isActive ? "relative" : "hidden",
      )}
      aria-hidden={!isActive}
    >
      {children}
    </div>
  );
}

export function MobileShell() {
  const { activeTab, setTab, isBusinessUser } = useTabNavigation();
  const { isDemoMode } = useDemoMode();
  const { openConversationId } = useChat();
  const managerChatOpen = !isDemoMode && isBusinessUser && Boolean(openConversationId);
  const platformHomeActive =
    !isDemoMode && (activeTab === "home" || activeTab === "explore");
  const [visitedTabs, setVisitedTabs] = useState<Set<TabId>>(
    () =>
      new Set<TabId>(
        isBusinessUser ? [activeTab] : [activeTab, "home"],
      ),
  );
  const [mode, setMode] = useState(isBusinessUser);

  // Adjust visited panels during render (no effect cascade / no enter animation).
  if (mode !== isBusinessUser) {
    setMode(isBusinessUser);
    setVisitedTabs(new Set<TabId>([activeTab]));
  } else if (!visitedTabs.has(activeTab)) {
    const next = new Set(visitedTabs);
    next.add(activeTab);
    setVisitedTabs(next);
  }

  return (
    <div
      className={cn(
        "relative mx-auto box-border min-h-dvh overflow-x-clip bg-background shadow-none sm:shadow-[0_0_60px_-15px_rgba(0,0,0,0.55)]",
        isDemoMode ? APP_SHELL_WIDTH_CLASS : PLATFORM_SHELL_WIDTH_CLASS,
        !isDemoMode && "lg:ml-56 lg:mr-8 lg:max-w-6xl",
      )}
      style={{ backgroundColor: "#0F1115" }}
    >
      <main
        className="box-border min-w-0 w-full max-w-full overflow-x-clip pt-6 lg:pt-8"
        style={{
          paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="relative min-w-0 w-full max-w-full overflow-x-clip">
          {managerChatOpen ? (
            <MessagesScreen isActive />
          ) : isBusinessUser ? (
            <>
              <TabPanel
                tab="notifications"
                activeTab={activeTab}
                visited={visitedTabs.has("notifications")}
              >
                {isDemoMode ? (
                  <BusinessNotificationsScreen />
                ) : (
                  <PlatformManagerRequestsScreen />
                )}
              </TabPanel>
              <TabPanel
                tab="calendar"
                activeTab={activeTab}
                visited={visitedTabs.has("calendar")}
              >
                {isDemoMode ? (
                  <BusinessCalendarScreen />
                ) : (
                  <PlatformManagerCalendarScreen />
                )}
              </TabPanel>
              <TabPanel
                tab="feste"
                activeTab={activeTab}
                visited={visitedTabs.has("feste")}
              >
                <BusinessFesteScreen />
              </TabPanel>
              <TabPanel
                tab="messages"
                activeTab={activeTab}
                visited={visitedTabs.has("messages")}
              >
                <MessagesScreen isActive={activeTab === "messages"} />
              </TabPanel>
              <TabPanel
                tab="profile"
                activeTab={activeTab}
                visited={visitedTabs.has("profile")}
              >
                {isDemoMode ? (
                  <ProfileScreen isActive={activeTab === "profile"} />
                ) : (
                  <PlatformManagerProfileScreen />
                )}
              </TabPanel>
            </>
          ) : (
            <>
              {isDemoMode ? (
              <TabPanel
                tab="explore"
                activeTab={activeTab}
                visited={visitedTabs.has("explore")}
              >
                <ExploreScreen />
              </TabPanel>
              ) : null}
              <TabPanel
                tab="home"
                activeTab={activeTab}
                visited={
                  visitedTabs.has("home") ||
                  (!isDemoMode && visitedTabs.has("explore"))
                }
                active={isDemoMode ? undefined : platformHomeActive}
              >
                <HomeScreen />
              </TabPanel>
              <TabPanel
                tab="events"
                activeTab={activeTab}
                visited={visitedTabs.has("events")}
              >
                <MyEventsScreen
                  isActive={activeTab === "events"}
                  onCreateEvent={() => setTab("home")}
                />
              </TabPanel>
              <TabPanel
                tab="messages"
                activeTab={activeTab}
                visited={visitedTabs.has("messages")}
              >
                <MessagesScreen isActive={activeTab === "messages"} />
              </TabPanel>
              <TabPanel
                tab="profile"
                activeTab={activeTab}
                visited={visitedTabs.has("profile")}
              >
                {isDemoMode ? (
                  <ProfileScreen isActive={activeTab === "profile"} />
                ) : (
                  <PlatformProfileScreen isActive={activeTab === "profile"} />
                )}
              </TabPanel>
              <TabPanel
                tab="notifications"
                activeTab={activeTab}
                visited={visitedTabs.has("notifications")}
              >
                <NotificationsScreen />
              </TabPanel>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
