"use client";

import { useLocale } from "@/context/locale-context";
import { leaveDemoForSite, useDemoMode } from "@/context/demo-mode-context";
import { DEMO_PRIMARY_BUTTON } from "@/lib/demo/buttons";
import { useBodyScrollLock } from "@/lib/body-scroll-lock";
import { APP_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";

export function DemoLanding() {
  const { t } = useLocale();
  const { landingState, bootError } = useDemoMode();
  const blocking = landingState === "completed" || landingState === "error";
  useBodyScrollLock(blocking);

  function leaveDemo() {
    leaveDemoForSite();
  }

  if (!blocking) return null;

  return (
    <div
      className="fixed inset-0 z-[80] overflow-y-auto bg-background"
      data-overlay-open="true"
    >
      <div
        className={cn(
          APP_SHELL_WIDTH_CLASS,
          "relative mx-auto flex min-h-dvh flex-col justify-center px-6 py-12",
        )}
      >
        {landingState === "error" ? (
          <div className="rounded-3xl border border-primary-black/10 bg-surface p-8 text-center shadow-xl">
            <h1 className="text-2xl font-bold text-primary-black">
              {t("Demo non avviata")}
            </h1>
            <p className="mt-3 text-sm text-primary-black/60">
              {t(bootError || "Non riesco a salvare i dati della demo. Riprova.")}
            </p>
            <button
              type="button"
              className={`${DEMO_PRIMARY_BUTTON} mt-6 h-[50px] w-full text-base`}
              onClick={() => window.location.reload()}
            >
              {t("Riprova")}
            </button>
            <button
              type="button"
              onClick={leaveDemo}
              className="mt-4 text-xs font-medium text-primary-black/45 underline-offset-2 hover:underline"
            >
              {t("Esci dalla demo")}
            </button>
          </div>
        ) : (
          <div className="rounded-3xl border border-primary-black/10 bg-surface p-8 text-center shadow-xl">
            <p className="font-[family-name:var(--font-brand)] text-sm font-semibold tracking-[0.2em] text-brand-teal uppercase">
              VibeUp
            </p>
            <h1 className="mt-4 text-2xl font-bold text-primary-black">
              {t("Hai già completato la demo, grazie per il tuo feedback!")}
            </h1>
            <p className="mt-3 text-sm text-primary-black/60">
              {t("Se vuoi aggiornare il tuo parere, scrivici a")}{" "}
              <a
                href="mailto:info@vibeupevents.com"
                className="font-semibold text-brand-teal"
              >
                info@vibeupevents.com
              </a>
              .
            </p>
            <button
              type="button"
              className={`${DEMO_PRIMARY_BUTTON} mt-6 h-[50px] w-full text-base`}
              onClick={leaveDemo}
            >
              {t("Torna al sito")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
