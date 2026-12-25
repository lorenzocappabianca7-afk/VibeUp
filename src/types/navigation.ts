export type ConsumerTabId = "explore" | "home" | "events" | "messages" | "profile";
export type BusinessTabId = "notifications" | "calendar" | "feste" | "profile";
export type TabId = ConsumerTabId | BusinessTabId;

export interface TabItem {
  id: TabId;
  label: string;
}

export const CONSUMER_TABS: TabItem[] = [
  { id: "explore", label: "Esplora" },
  { id: "home", label: "Home" },
  { id: "events", label: "Eventi" },
  { id: "profile", label: "Profilo" },
];

export const BUSINESS_TABS: TabItem[] = [
  { id: "notifications", label: "Notifiche" },
  { id: "calendar", label: "Calendario" },
  { id: "feste", label: "Feste" },
  { id: "profile", label: "Profilo" },
];

/** Platform consumer bar. Demo keeps CONSUMER_TABS. */
export const PLATFORM_CONSUMER_TABS: TabItem[] = [
  { id: "events", label: "La mia festa" },
  { id: "home", label: "Home" },
  { id: "messages", label: "Messaggi" },
  { id: "profile", label: "Profilo" },
];

/** Hidden chrome on pre-launch pages such as /iscriviti. */
export const PRELAUNCH_PLATFORM_CONSUMER_TABS: TabItem[] = [
  { id: "home", label: "Scopri" },
  { id: "events", label: "La mia festa" },
  { id: "messages", label: "Messaggi" },
  { id: "profile", label: "Profilo" },
];

/** Platform manager bar. Demo keeps BUSINESS_TABS. */
export const PLATFORM_BUSINESS_TABS: TabItem[] = [
  { id: "notifications", label: "Richieste" },
  { id: "calendar", label: "Calendario" },
  { id: "profile", label: "Locale" },
];

/** @deprecated Prefer CONSUMER_TABS — kept for gradual migration */
export const TABS = CONSUMER_TABS;

export const ALL_TAB_IDS = new Set<TabId>([
  ...CONSUMER_TABS.map((tab) => tab.id),
  ...BUSINESS_TABS.map((tab) => tab.id),
  ...PLATFORM_CONSUMER_TABS.map((tab) => tab.id),
  ...PLATFORM_BUSINESS_TABS.map((tab) => tab.id),
  "messages",
  "explore",
  "feste",
  "notifications",
]);

export function isBusinessTabId(tab: string): tab is BusinessTabId {
  return BUSINESS_TABS.some((item) => item.id === tab);
}

export function isPlatformBusinessTabId(tab: string): boolean {
  return (
    tab === "notifications" ||
    tab === "calendar" ||
    tab === "messages" ||
    tab === "profile" ||
    tab === "feste"
  );
}

export function isConsumerTabId(tab: string): tab is ConsumerTabId {
  return (
    tab === "explore" ||
    tab === "home" ||
    tab === "events" ||
    tab === "messages" ||
    tab === "profile"
  );
}
