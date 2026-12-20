"use client";

import { DemoLanguageSwitch } from "@/components/demo/demo-language-switch";
import { DemoLanding } from "@/components/demo/demo-landing";
import { DemoScreenFrame } from "@/components/demo/demo-screen-frame";
import { useLocale } from "@/context/locale-context";
import { leaveDemoForSite, useDemoMode } from "@/context/demo-mode-context";
import { DEMO_PRIMARY_BUTTON, DEMO_SECONDARY_BUTTON } from "@/lib/demo/buttons";
import { useBodyScrollLock } from "@/lib/body-scroll-lock";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * When the demo cookie is off this is a pass-through.
 * Demo screens mount only inside DemoGate / DemoLanding.
 * Admin routes stay outside the overlay.
 */
export function DemoLayer({ children }: { children: ReactNode }) {
  const { isDemoMode, landingState } = useDemoMode();
  const pathname = usePathname() || "/";
  const isAdminRoute = pathname.startsWith("/admin");

  useEffect(() => {
    if (!isDemoMode || isAdminRoute) return;
    const root = document.documentElement;
    const body = document.body;
    root.dataset.demoMode = "true";
    root.style.setProperty("background-color", "#0F1115", "important");
    body.style.setProperty("background-color", "#0F1115", "important");
    return () => {
      delete root.dataset.demoMode;
      root.style.setProperty("background-color", "#0F1115", "important");
      body.style.setProperty("background-color", "#0F1115", "important");
    };
  }, [isAdminRoute, isDemoMode]);

  if (!isDemoMode || isAdminRoute) return children;

  const appUnlocked = landingState === "ready";

  return (
    <>
      <style>{`html[data-demo-mode],html[data-demo-mode] body{-webkit-text-size-adjust:100%;text-size-adjust:100%}html[data-demo-mode]{--vu-demo-pad:calc(7rem + env(safe-area-inset-bottom, 0px))}html[data-demo-mode] input:not([type=checkbox]):not([type=radio]):not([type=range]),html[data-demo-mode] textarea,html[data-demo-mode] select{font-size:16px}`}</style>
      <DemoExitControl />
      <div
        className="pt-11"
        aria-hidden={!appUnlocked}
        inert={!appUnlocked || undefined}
      >
        <Suspense fallback={children}>
          <DemoScreenFrame>{children}</DemoScreenFrame>
        </Suspense>
      </div>
      <DemoLanding />
    </>
  );
}

function DemoExitControl() {
  const { t } = useLocale();
  const [confirmOpen, setConfirmOpen] = useState(false);
  useBodyScrollLock(confirmOpen);

  return (
    <>
      <div
        className="fixed inset-x-0 top-0 z-[75] flex items-center justify-between bg-background px-3"
        style={{
          height: "calc(env(safe-area-inset-top, 0px) + 2.75rem)",
          paddingTop: "env(safe-area-inset-top, 0px)",
        }}
      >
        <DemoLanguageSwitch />
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="rounded-full px-2 py-1 text-[11px] font-medium text-primary-black/55"
        >
          {t("Esci dalla demo")}
        </button>
      </div>
      {confirmOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[90] flex items-end justify-center"
              data-overlay-open="true"
            >
              <button
                type="button"
                className="absolute inset-0 bg-black/50"
                aria-label={t("Resta")}
                onClick={() => setConfirmOpen(false)}
              />
              <div
                className="relative w-full max-w-md rounded-t-3xl border-t border-[#2A2C33] bg-[#1A1C21] px-5 pt-2.5 text-[#F5F5F7]"
                style={{
                  paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))",
                }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="demo-exit-title"
              >
                <div className="mx-auto mb-4 h-[5px] w-9 rounded-full bg-[#3A3C44]" />
                <h2
                  id="demo-exit-title"
                  className="text-center font-[family-name:var(--font-brand)] text-xl font-extrabold"
                >
                  {t("Vuoi uscire dalla demo?")}
                </h2>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className={`${DEMO_PRIMARY_BUTTON} mt-5 h-[50px] w-full text-[17px]`}
                >
                  {t("Resta")}
                </button>
                <button
                  type="button"
                  onClick={() => leaveDemoForSite()}
                  className={`${DEMO_SECONDARY_BUTTON} mt-3 h-[50px] w-full text-[17px]`}
                >
                  {t("Esci")}
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** Render children only while demo mode is on. Use for new demo-only UI. */
export function DemoGate({ children }: { children: ReactNode }) {
  const { isDemoMode } = useDemoMode();
  if (!isDemoMode) return null;
  return children;
}
