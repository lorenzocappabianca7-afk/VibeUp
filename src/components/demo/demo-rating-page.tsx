"use client";

import { DemoBookingSpeedCard } from "@/components/demo/demo-booking-speed-card";
import { useDemoLanguage } from "@/context/demo-language-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { DEMO_PRIMARY_BUTTON, DEMO_SECONDARY_BUTTON } from "@/lib/demo/buttons";
import { scrollDemoPageToTop } from "@/lib/demo/scroll-top";
import { APP_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useLayoutEffect, useState } from "react";

export function DemoRatingPage() {
  const {
    isDemoMode,
    session,
    selectedLocations,
    completeDemoSession,
    landingState,
  } = useDemoMode();
  const [rating, setRating] = useState<number | null>(null);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [wouldUse, setWouldUse] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { t } = useDemoLanguage();

  useLayoutEffect(() => {
    scrollDemoPageToTop();
  }, []);

  const canSubmit = rating !== null && wouldUse !== null && !submitting;
  const previewRating = hoverRating ?? rating;

  if (!isDemoMode || landingState === "completed") return null;
  if (!session?.bookingConfirmed) return null;

  async function handleSubmit() {
    if (rating === null || wouldUse === null || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await completeDemoSession({
        selectedLocations,
        rating,
        wouldUseForEighteenth: wouldUse,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Non riesco a inviare il feedback. Riprova."),
      );
      setSubmitting(false);
    }
  }

  return (
    <div
      className={cn(
        APP_SHELL_WIDTH_CLASS,
        "mx-auto min-h-dvh px-6 py-10",
      )}
    >
      <h1 className="text-2xl font-bold text-primary-black">
        {t("Com’è andata?")}
      </h1>
      <p className="mt-2 text-sm text-primary-black/60">
        {t("Un attimo per dirci cosa ne pensi. Poi la demo è conclusa.")}
      </p>

      <DemoBookingSpeedCard
        firstName={session.firstName}
        startedAt={session.sessionCreatedAt}
        endedAt={session.bookingConfirmedAt}
      />

      <fieldset className="mt-8">
        <legend className="text-base font-bold leading-snug text-primary-black">
          {t("Valuta la tua esperienza demo di VibeUp da 1 a 5 stelle")}
        </legend>
        <div
          className="mt-4 flex items-center justify-center gap-1.5 sm:gap-2"
          onPointerLeave={() => setHoverRating(null)}
        >
          {[1, 2, 3, 4, 5].map((value) => {
            const filled = previewRating !== null && value <= previewRating;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setRating(value)}
                onPointerEnter={() => setHoverRating(value)}
                className="flex h-12 w-12 items-center justify-center rounded-full touch-feedback"
                style={{ color: filled ? "#f091b2" : "rgba(245, 245, 247, 0.28)" }}
                aria-label={
                  value === 1
                    ? t("1 stella")
                    : t("{count} stelle").replaceAll("{count}", String(value))
                }
                aria-pressed={rating !== null && value <= rating}
              >
                <Star
                  className="h-9 w-9"
                  fill={filled ? "#f091b2" : "none"}
                  stroke={filled ? "#f091b2" : "currentColor"}
                  strokeWidth={1.6}
                  aria-hidden
                />
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="text-sm font-semibold text-primary-black">
          {t("La useresti per organizzare il tuo diciottesimo?")}
        </legend>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setWouldUse(true)}
            className={cn(
              DEMO_PRIMARY_BUTTON,
              "py-3 text-sm",
              wouldUse === true ? "ring-2 ring-[#0F1115]" : "",
            )}
            aria-pressed={wouldUse === true}
          >
            {t("Sì")}
          </button>
          <button
            type="button"
            onClick={() => setWouldUse(false)}
            className={cn(
              DEMO_SECONDARY_BUTTON,
              "py-3 text-sm",
              wouldUse === false ? "bg-[#3ECFCF]/15" : "",
            )}
            aria-pressed={wouldUse === false}
          >
            {t("No")}
          </button>
        </div>
      </fieldset>

      {error ? (
        <p className="mt-4 text-xs font-medium text-brand-pink">{t(error)}</p>
      ) : null}

      <button
        type="button"
        className={cn(DEMO_PRIMARY_BUTTON, "mt-8 h-[50px] w-full text-base")}
        disabled={!canSubmit || !session}
        onClick={handleSubmit}
      >
        {submitting ? t("Invio…") : t("Invia")}
      </button>

      {!session ? (
        <p className="mt-4 text-center text-xs text-primary-black/45">
          {t("Sessione demo non trovata.")}
        </p>
      ) : null}
    </div>
  );
}
