"use client";

import { DemoBookingSpeedCard } from "@/components/demo/demo-booking-speed-card";
import { useDemoLanguage } from "@/context/demo-language-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { DEMO_PRIMARY_BUTTON, DEMO_SECONDARY_BUTTON } from "@/lib/demo/buttons";
import { demoFallbackEventDate } from "@/lib/demo/book";
import { readDemoSignupId } from "@/lib/demo/signup-gate";
import { readDemoSession } from "@/lib/demo/session";
import { demoVendorAdminLabel, readDemoVendorPicks } from "@/lib/demo/vendor-picks";
import { markDemoStep } from "@/lib/demo/steps";
import { scrollDemoPageToTop } from "@/lib/demo/scroll-top";
import { APP_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";
import { EXPLORE_GUEST_MIN } from "@/types/location";
import { PARTY_SERVICE_OPTIONS } from "@/types/party-criteria";
import { Star } from "lucide-react";
import { useLayoutEffect, useState } from "react";

export function DemoRatingPage() {
  const {
    isDemoMode,
    session,
    selectedLocations,
    bookedLocation,
    completeDemoSession,
    landingState,
  } = useDemoMode();
  const [rating, setRating] = useState<number | null>(null);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [wouldUse, setWouldUse] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [helpPhase, setHelpPhase] = useState<"idle" | "saving" | "saved">("idle");
  const [helpError, setHelpError] = useState("");
  const { criteria } = usePartyCriteria();
  const { t } = useDemoLanguage();

  useLayoutEffect(() => {
    scrollDemoPageToTop();
  }, []);

  const canSubmit = rating !== null && wouldUse !== null && !submitting;
  const previewRating = hoverRating ?? rating;

  if (!isDemoMode || landingState === "completed") return null;
  if (!session?.bookingConfirmed) return null;

  async function askForHelp() {
    if (helpPhase !== "idle") return;
    const signupId = readDemoSignupId();
    const location = bookedLocation ?? selectedLocations.at(-1) ?? null;
    const partyDate = criteria.dates[0] ?? criteria.dateFrom ?? demoFallbackEventDate();
    if (!signupId || !location) {
      setHelpError("Non riesco a salvare la richiesta. Riprova.");
      return;
    }
    setHelpPhase("saving");
    setHelpError("");
    try {
      const response = await fetch("/api/demo/real-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signupId,
          locationId: location.id,
          locationName: location.name,
          partyDate,
          guestCount: criteria.guestCount ?? EXPLORE_GUEST_MIN,
          partyServices: criteria.partyServices.map(
            (id) => PARTY_SERVICE_OPTIONS.find((item) => item.id === id)?.label ?? id,
          ),
          djOutcome: demoVendorAdminLabel(readDemoVendorPicks(readDemoSession()?.id ?? "")?.dj),
          photographerOutcome: demoVendorAdminLabel(
            readDemoVendorPicks(readDemoSession()?.id ?? "")?.photographer,
          ),
          consent: true,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok && body.error !== "already") {
        setHelpPhase("idle");
        setHelpError("Non riesco a salvare la richiesta. Riprova.");
        return;
      }
      markDemoStep("interest");
      setHelpPhase("saved");
    } catch {
      setHelpPhase("idle");
      setHelpError("Non riesco a salvare la richiesta. Riprova.");
    }
  }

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

      <section className="mt-8 rounded-2xl border border-white/10 bg-surface px-4 py-4">
        <h2 className="font-[family-name:var(--font-brand)] text-lg font-extrabold text-primary-black">
          {t("Vuoi organizzarla davvero con VibeUp?")}
        </h2>
        {helpPhase === "saved" ? (
          <p className="mt-3 text-sm font-semibold text-brand-teal">
            {t("Perfetto! Ti scriviamo noi su WhatsApp entro 24 ore.")}
          </p>
        ) : (
          <>
            <button
              type="button"
              className={cn(DEMO_PRIMARY_BUTTON, "mt-4 h-[50px] w-full text-base")}
              disabled={helpPhase === "saving"}
              onClick={() => void askForHelp()}
            >
              {helpPhase === "saving" ? t("Invio in corso…") : t("Sì, aiutatemi")}
            </button>
            <p className="mt-3 text-xs leading-snug text-primary-black/55">
              {t("Toccando, accetti di essere contattato da VibeUp e che i dati della festa vengano condivisi con il locale scelto per verificarne la disponibilità.")}
            </p>
            {helpError ? (
              <p className="mt-2 text-xs font-medium text-brand-pink">{t(helpError)}</p>
            ) : null}
          </>
        )}
      </section>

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
