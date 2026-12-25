"use client";

import { VibeUpCalendar } from "@/components/ui/vibeup-calendar";
import { SafeImage } from "@/components/ui/safe-image";
import { useAppState } from "@/context/app-state-context";
import { useDemoLanguage } from "@/context/demo-language-context";
import {
  requestEmailCode,
  startGoogleSignIn,
  verifyEmailCode,
} from "@/lib/auth/passwordless";
import { useBodyScrollLock } from "@/lib/body-scroll-lock";
import { todayIso } from "@/lib/calendar-date";
import { formatEuro, intlLocale } from "@/lib/locale/format";
import { dateFromCalendarValue } from "@/lib/calendar-date";
import { Info, X } from "lucide-react";
import { useEffect, useState } from "react";

interface PlatformRequestSheetProps {
  open: boolean;
  locationId: string;
  locationName: string;
  locationCity: string;
  imageUrl: string;
  date: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  price: number;
  serviceLines?: string[];
  sending: boolean;
  error: string | null;
  returnPath: string;
  onClose: () => void;
  onDateChange: (value: string) => void;
  onSend: () => void;
  onPersistDraft: (autoSend: boolean) => void;
  contactShareConsent: boolean;
  onContactShareConsentChange: (value: boolean) => void;
}

function formatRequestDate(locale: "it" | "en", value: string) {
  const date = dateFromCalendarValue(value);
  if (!date) return "";
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function PlatformRequestSheet({
  open,
  locationId,
  locationName,
  locationCity,
  imageUrl,
  date,
  startTime,
  endTime,
  guestCount,
  price,
  serviceLines = [],
  sending,
  error,
  returnPath,
  onClose,
  onDateChange,
  onSend,
  onPersistDraft,
  contactShareConsent,
  onContactShareConsentChange,
}: PlatformRequestSheetProps) {
  const { lang, t } = useDemoLanguage();
  const { isGuest, isStorageHydrated } = useAppState();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [blockedDates, setBlockedDates] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !locationId) return;
    let cancelled = false;
    async function loadBlocked() {
      const dateQuery = date ? `?date=${encodeURIComponent(date)}` : "";
      const response = await fetch(
        `/api/catalog/listings/${encodeURIComponent(locationId)}/blocked-dates${dateQuery}`,
      );
      if (!response.ok) return;
      const payload = (await response.json().catch(() => null)) as {
        dates?: string[];
      } | null;
      if (!cancelled) setBlockedDates(payload?.dates ?? []);
    }
    void loadBlocked();
    return () => {
      cancelled = true;
    };
  }, [date, locationId, open]);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authInfo, setAuthInfo] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const loggedIn = isStorageHydrated && !isGuest;

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    setCalendarOpen(false);
    setAuthError("");
    setAuthInfo("");
    setAuthBusy(false);
  }, [open]);

  if (!open) return null;

  async function handleGoogle() {
    setAuthBusy(true);
    setAuthError("");
    onPersistDraft(true);
    const result = await startGoogleSignIn(returnPath);
    setAuthBusy(false);
    if (!result.ok) setAuthError(result.error);
  }

  async function handleMagicLink() {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail.includes("@")) {
      setAuthError(t("Inserisci un’email valida."));
      return;
    }
    setAuthBusy(true);
    setAuthError("");
    setAuthInfo("");
    onPersistDraft(true);
    if (!codeSent) {
      const result = await requestEmailCode({
        email: trimmedEmail,
        name: trimmedEmail.split("@")[0] || "ciao",
        next: returnPath,
        purpose: "login",
      });
      setAuthBusy(false);
      if (!result.ok) {
        setAuthError(result.error);
        return;
      }
      setCodeSent(true);
      setAuthInfo(result.message);
      return;
    }
    const verified = await verifyEmailCode({
      email: trimmedEmail,
      code: code.trim(),
      purpose: "login",
    });
    setAuthBusy(false);
    if (!verified.ok) {
      setAuthError(verified.error);
    }
  }

  function handleSendClick() {
    if (!date) {
      setCalendarOpen(true);
      return;
    }
    if (!contactShareConsent) {
      return;
    }
    if (loggedIn) {
      onSend();
      return;
    }
    void handleMagicLink();
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0F1115]/70 lg:items-center">
      <button
        type="button"
        className="absolute inset-0"
        aria-label={t("Chiudi")}
        onClick={onClose}
      />
      <div className="relative z-[1] flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border-t border-platform-border bg-platform-surface-2 lg:max-h-[86dvh] lg:rounded-[28px] lg:border">
        <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-[#2A2C33]" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="font-[family-name:var(--font-brand)] text-[22px] font-extrabold text-platform-text">
            {t("La tua richiesta")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#23252B] text-platform-text"
            aria-label={t("Chiudi")}
          >
            <X className="h-4 w-4" strokeWidth={2.4} aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          <div className="overflow-hidden rounded-[20px] border border-platform-border bg-platform-surface">
            <div className="flex items-center gap-3 p-3">
              <div className="relative h-14 w-14 overflow-hidden rounded-[14px] bg-platform-border">
                <SafeImage
                  src={imageUrl}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="56px"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate font-[family-name:var(--font-brand)] text-[16px] font-extrabold text-platform-text">
                  {locationName}
                </p>
                <p className="text-[13px] text-platform-text-secondary">
                  {locationCity}
                </p>
              </div>
            </div>
            <div className="border-t border-platform-border px-3.5">
              <div className="flex h-11 items-center justify-between text-[14.5px]">
                <span className="text-platform-text-secondary">{t("Data")}</span>
                <span className="flex items-center gap-2.5">
                  <span className="font-semibold text-platform-text">
                    {date ? formatRequestDate(lang, date) : t("Da scegliere")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen((current) => !current)}
                    className="text-[13px] font-semibold text-platform-teal"
                  >
                    {t("Cambia")}
                  </button>
                </span>
              </div>
              {calendarOpen ? (
                <div className="pb-3">
                  <VibeUpCalendar
                    selectedDates={date ? [date] : []}
                    maxSelected={1}
                    minDate={todayIso()}
                    disabledDates={blockedDates}
                    onSelectDate={(value) => {
                      void (async () => {
                        const response = await fetch(
                          `/api/catalog/listings/${encodeURIComponent(locationId)}/blocked-dates?date=${encodeURIComponent(value)}`,
                        );
                        const payload = (await response.json().catch(() => null)) as {
                          dates?: string[];
                        } | null;
                        const dates = payload?.dates ?? blockedDates;
                        setBlockedDates(dates);
                        if (dates.includes(value)) return;
                        onDateChange(value);
                        setCalendarOpen(false);
                      })();
                    }}
                  />
                </div>
              ) : null}
              <div className="flex h-11 items-center justify-between border-t border-platform-divider text-[14.5px]">
                <span className="text-platform-text-secondary">{t("Orario")}</span>
                <span className="font-semibold text-platform-text">
                  {startTime} – {endTime}
                </span>
              </div>
              <div className="flex h-11 items-center justify-between border-t border-platform-divider text-[14.5px]">
                <span className="text-platform-text-secondary">{t("Ospiti")}</span>
                <span className="font-semibold text-platform-text">{guestCount}</span>
              </div>
              <div className="flex h-12 items-center justify-between border-t border-platform-divider text-[14.5px]">
                <span className="text-platform-text-secondary">
                  {t("Prezzo indicativo")}
                </span>
                <span className="font-[family-name:var(--font-brand)] text-[17px] font-extrabold text-platform-text">
                  {formatEuro(lang, price)}
                </span>
              </div>
              {serviceLines.length > 0 ? (
                <div className="border-t border-platform-divider py-3">
                  <p className="text-[13px] text-platform-text-secondary">Servizi</p>
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {serviceLines.map((line) => (
                      <li
                        key={line}
                        className="text-[14.5px] font-semibold text-platform-text"
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>

          {loggedIn ? null : (
            <div className="mt-4 flex flex-col gap-2.5">
              <p className="text-[14px] font-semibold text-platform-text">
                {t("Per inviarla, accedi in un attimo")}
              </p>
              <button
                type="button"
                onClick={() => void handleGoogle()}
                className="flex h-12 items-center justify-center rounded-[14px] border border-platform-border bg-platform-surface text-[15px] font-semibold text-platform-text"
              >
                {t("Continua con Google")}
              </button>
              <div className="hidden" hidden aria-hidden="true">
                <button type="button">{t("Con Apple")}</button>
              </div>
              <form
                className="flex flex-col gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleMagicLink();
                }}
              >
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={t("La tua email")}
                  className="h-12 rounded-[14px] border border-platform-border bg-platform-surface px-3.5 text-[15px] text-platform-text outline-none placeholder:text-platform-text-tertiary"
                />
                {codeSent ? (
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder={t("Codice a 6 cifre")}
                    className="h-12 rounded-[14px] border border-platform-border bg-platform-surface px-3.5 text-center text-[18px] tracking-[0.3em] text-platform-text outline-none placeholder:text-platform-text-tertiary"
                  />
                ) : null}
                <button
                  type="submit"
                  className="text-center text-[13.5px] font-semibold text-platform-teal"
                >
                  {codeSent ? t("Entra con il codice") : t("Continua con email")}
                </button>
              </form>
              {authError ? (
                <p className="text-[13px] font-semibold text-platform-pink">
                  {authError}
                </p>
              ) : null}
              {authInfo ? (
                <p className="text-[13px] text-platform-text-secondary">{authInfo}</p>
              ) : null}
            </div>
          )}

          <label className="mt-4 flex items-start gap-2.5 text-[13px] leading-[1.45] text-platform-text">
            <input
              type="checkbox"
              checked={contactShareConsent}
              onChange={(event) => onContactShareConsentChange(event.target.checked)}
              className="mt-1 h-4 w-4 shrink-0"
            />
            <span>
              {t(
                "Se la festa viene confermata, accetto che VibeUp condivida i miei contatti con il locale",
              )}
            </span>
          </label>

          <div className="mt-4 flex items-start gap-2.5 text-[13px] leading-[1.45] text-platform-text-secondary">
            <Info className="mt-0.5 h-[17px] w-[17px] shrink-0 text-platform-teal" aria-hidden />
            <p>
              {t(
                "Non paghi niente adesso. Il locale conferma la data, di solito entro 24 ore, e ti avvisiamo.",
              )}
            </p>
          </div>
          {error ? (
            <p className="mt-3 text-[13px] font-semibold text-platform-pink">{error}</p>
          ) : null}
        </div>

        <div
          className="border-t border-platform-divider bg-platform-surface-2 px-5 pt-3.5"
          style={{
            paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))",
          }}
        >
          <button
            type="button"
            onClick={handleSendClick}
            disabled={sending || authBusy || (loggedIn && !contactShareConsent)}
            className="flex h-[54px] w-full items-center justify-center rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[16px] font-extrabold text-ink-inverse disabled:opacity-60"
          >
            {sending || authBusy ? t("Invio…") : t("Invia richiesta")}
          </button>
        </div>
      </div>
    </div>
  );
}
