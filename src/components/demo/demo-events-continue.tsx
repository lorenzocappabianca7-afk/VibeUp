"use client";

import { useDemoLanguage } from "@/context/demo-language-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { DEMO_PRIMARY_BUTTON } from "@/lib/demo/buttons";
import { scrollDemoPageToTop } from "@/lib/demo/scroll-top";
import { APP_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createPortal } from "react-dom";

export function DemoEventsContinueBar() {
  const { t } = useDemoLanguage();
  const { isDemoMode, session, bookingConfirmed } = useDemoMode();
  const router = useRouter();

  useEffect(() => {
    if (!isDemoMode || !bookingConfirmed) return;
    router.prefetch("/demo/rating");
  }, [bookingConfirmed, isDemoMode, router]);

  if (!isDemoMode || !session || session.completed || !bookingConfirmed) {
    return null;
  }
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={cn(
        "fixed inset-x-0 z-[54] mx-auto w-full border-t border-[#2A2C33] bg-[#1A1C21]",
        APP_SHELL_WIDTH_CLASS,
      )}
      style={{
        bottom: "calc(5.15rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <p className="min-w-0 flex-1 text-sm font-bold text-[#F5F5F7]">
          {t("La tua festa è pronta!")}
        </p>
        <button
          type="button"
          onClick={() => {
            scrollDemoPageToTop();
            router.push("/demo/rating", { scroll: true });
          }}
          className={`${DEMO_PRIMARY_BUTTON} h-11 shrink-0 px-5 text-sm`}
        >
          {t("Continua")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
