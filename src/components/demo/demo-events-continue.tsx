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
        "fixed inset-x-0 z-20 mx-auto w-full px-4",
        APP_SHELL_WIDTH_CLASS,
      )}
      style={{
        bottom: "calc(13.9rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div className="rounded-2xl border border-brand-teal/30 bg-surface/95 px-4 py-3 shadow-[0_10px_30px_-12px_rgba(62,207,207,0.9)] backdrop-blur-md">
        <p className="text-center text-sm font-bold text-primary-black">
          {t("Evento confermato")}
        </p>
        <button
          type="button"
          onClick={() => {
            scrollDemoPageToTop();
            router.push("/demo/rating", { scroll: true });
          }}
          className={`${DEMO_PRIMARY_BUTTON} mt-3 w-full px-6 py-3 text-sm`}
        >
          {t("Continua")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
