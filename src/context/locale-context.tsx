"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  readDemoLanguage,
  writeDemoLanguage,
  type DemoLanguage,
} from "@/lib/demo/language";
import { writeLocaleChoice } from "@/lib/locale/cookies";
import { translate } from "@/lib/locale/translate";
import { isPlatformItalianOnlyPath } from "@/lib/platform-locale";
import { usePathname } from "next/navigation";

interface LocaleContextValue {
  locale: DemoLanguage;
  lang: DemoLanguage;
  setLocale: (locale: DemoLanguage) => void;
  setLang: (locale: DemoLanguage) => void;
  t: (text: string) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  locale: initialLocale,
  children,
}: {
  locale: DemoLanguage;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const platformItalian = isPlatformItalianOnlyPath(pathname);
  const [locale, setLocaleState] = useState(
    platformItalian ? "it" : initialLocale,
  );
  const [fromServer, setFromServer] = useState(initialLocale);
  const saveQueue = useRef(Promise.resolve());
  if (initialLocale !== fromServer) {
    setFromServer(initialLocale);
    setLocaleState(platformItalian ? "it" : initialLocale);
  }

  useLayoutEffect(() => {
    if (platformItalian) {
      setLocaleState("it");
      return;
    }
    setLocaleState(readDemoLanguage());
  }, [platformItalian]);

  useLayoutEffect(() => {
    const active = platformItalian ? "it" : locale;
    window.__vibeupDemoLang = active;
    document.documentElement.lang = active;
    document.documentElement.dataset.vibeupLang = active;
    window.__vibeupActivateDemoLang?.();
    if (!platformItalian) writeDemoLanguage(active);
    const siteTitle = translate(active, "VibeUp — Organizza feste senza stress");
    const otherTitle = translate(
      active === "en" ? "it" : "en",
      "VibeUp — Organizza feste senza stress",
    );
    if (document.title === otherTitle || document.title === siteTitle) {
      document.title = siteTitle;
    }
  }, [locale, platformItalian]);

  const setLocale = useCallback((next: DemoLanguage) => {
    if (platformItalian) {
      setLocaleState("it");
      return;
    }
    setLocaleState(next);
    window.__vibeupDemoLang = next;
    document.documentElement.lang = next;
    document.documentElement.dataset.vibeupLang = next;
    writeLocaleChoice(next);
    saveQueue.current = saveQueue.current
      .then(() =>
        fetch("/api/launch/locale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale: next }),
        }),
      )
      .then(() => undefined)
      .catch(() => undefined);
  }, [platformItalian]);

  const activeLocale = platformItalian ? "it" : locale;
  const value = useMemo<LocaleContextValue>(() => {
    const t = (text: string) => translate(activeLocale, text);
    return {
      locale: activeLocale,
      lang: activeLocale,
      setLocale,
      setLang: setLocale,
      t,
    };
  }, [activeLocale, setLocale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    const t = (text: string) => text;
    return {
      locale: "it" as const,
      lang: "it" as const,
      setLocale: (_locale: DemoLanguage) => {},
      setLang: (_locale: DemoLanguage) => {},
      t,
    };
  }
  return context;
}

export function useDemoLanguage() {
  const { lang, setLang, t } = useLocale();
  return { lang, setLang, t };
}
